import { and, desc, eq, gte, inArray, isNull, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { exerciseLogs, foodLogs, importJobs, sleepLogs, waterLogs } from "@/db/schema";
import {
  exerciseValues,
  foodValues,
  sleepValues,
  waterValues,
} from "@/lib/health/log-values";
import { overlapsMost, type TimeSpan } from "@/lib/import/overlap";
import type { ImportJobDto } from "@/lib/types";
import { ensureUserPreferences } from "@/lib/user-defaults";
import type { ImportBatchRecord, ImportSource } from "@/lib/validators/import";
import { LOG_SCHEMAS, SYNC_DOMAINS, type SyncDomain } from "@/lib/validators/sync";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type ImportJobRow = typeof importJobs.$inferSelect;

const LOG_TABLES = {
  water: waterLogs,
  food: foodLogs,
  exercise: exerciseLogs,
  sleep: sleepLogs,
} as const;

/** An import still running after this long was abandoned. */
const ABANDONED_AFTER_MS = 60 * 60 * 1000;
const DAY_MS = 86_400_000;
const MAX_FUTURE_MS = DAY_MS;

function toJobDto(row: ImportJobRow): ImportJobDto {
  const abandoned =
    row.status === "processing" &&
    Date.now() - row.createdAt.getTime() > ABANDONED_AFTER_MS;
  return {
    id: row.id,
    source: row.source as ImportSource,
    status: abandoned ? "interrupted" : (row.status as ImportJobDto["status"]),
    totalRecords: row.totalRecords,
    importedRecords: row.importedRecords,
    skippedRecords: row.skippedRecords,
    errorMessage: row.errorMessage,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listImports(userId: string, limit = 5): Promise<ImportJobDto[]> {
  const rows = await db
    .select()
    .from(importJobs)
    .where(eq(importJobs.userId, userId))
    .orderBy(desc(importJobs.createdAt))
    .limit(limit);
  return rows.map(toJobDto);
}

export async function createImport(
  userId: string,
  source: ImportSource
): Promise<ImportJobDto> {
  const [row] = await db
    .insert(importJobs)
    .values({ userId, source, status: "processing" })
    .returning();
  return toJobDto(row);
}

/** Closes a running import. Null when there is none with this id. */
export async function finishImport(
  userId: string,
  id: string,
  result: { status: "completed" | "failed"; errorMessage?: string }
): Promise<ImportJobDto | null> {
  const [row] = await db
    .update(importJobs)
    .set({
      status: result.status,
      errorMessage: result.errorMessage ?? null,
      completedAt: new Date(),
    })
    .where(
      and(
        eq(importJobs.id, id),
        eq(importJobs.userId, userId),
        eq(importJobs.status, "processing")
      )
    )
    .returning();
  return row ? toJobDto(row) : null;
}

/** Ids already imported. Deleted entries count, so they do not come back. */
async function importedIds(
  tx: Transaction,
  domain: SyncDomain,
  userId: string,
  source: string,
  ids: string[]
): Promise<Set<string>> {
  const table = LOG_TABLES[domain];
  const rows = await tx
    .select({ externalId: table.externalId })
    .from(table)
    .where(
      and(
        eq(table.userId, userId),
        eq(table.source, source),
        inArray(table.externalId, ids)
      )
    );
  return new Set(rows.map((row) => row.externalId!));
}

const exerciseSpan = (row: {
  startedAt: Date;
  endedAt: Date | null;
  durationMinutes: number;
}): TimeSpan => ({
  start: row.startedAt.getTime(),
  end: row.endedAt?.getTime() ?? row.startedAt.getTime() + row.durationMinutes * 60_000,
});

const sleepSpan = (row: { bedtime: Date; wakeTime: Date }): TimeSpan => ({
  start: row.bedtime.getTime(),
  end: row.wakeTime.getTime(),
});

/** Keeps rows that do not repeat a logged entry or an earlier row of the batch. */
function withoutOverlaps<T>(rows: T[], spanOf: (row: T) => TimeSpan, logged: TimeSpan[]): T[] {
  const taken = [...logged];
  return rows.filter((row) => {
    const span = spanOf(row);
    if (taken.some((other) => overlapsMost(span, other))) return false;
    taken.push(span);
    return true;
  });
}

/** Earliest start and latest end, a day wider so entries that began before still count. */
function windowOf(spans: TimeSpan[]): { from: Date; to: Date } {
  let from = Infinity;
  let to = -Infinity;
  for (const span of spans) {
    from = Math.min(from, span.start);
    to = Math.max(to, span.end);
  }
  return { from: new Date(from - DAY_MS), to: new Date(to) };
}

/** Writes one domain's entries. Returns how many were new. */
async function insertDomain(
  tx: Transaction,
  context: { userId: string; source: string; timezone: string; now: Date },
  domain: SyncDomain,
  records: ImportBatchRecord[]
): Promise<number> {
  const { userId, source, timezone, now } = context;
  const known = await importedIds(
    tx,
    domain,
    userId,
    source,
    records.map((record) => record.externalId)
  );
  const fresh = records.filter((record) => {
    if (known.has(record.externalId)) return false;
    known.add(record.externalId);
    return true;
  });
  const latest = now.getTime() + MAX_FUTURE_MS;
  const stamp = { userId, source, editedAt: now, updatedAt: now };

  switch (domain) {
    case "water": {
      const rows = fresh.flatMap(({ externalId, data }) => {
        const parsed = LOG_SCHEMAS.water.safeParse(data);
        if (!parsed.success) return [];
        const values = waterValues(parsed.data, now);
        return values.loggedAt.getTime() > latest ? [] : [{ ...values, ...stamp, externalId }];
      });
      if (rows.length === 0) return 0;
      const added = await tx
        .insert(waterLogs)
        .values(rows)
        .onConflictDoNothing()
        .returning({ id: waterLogs.id });
      return added.length;
    }
    case "food": {
      const rows = fresh.flatMap(({ externalId, data }) => {
        const parsed = LOG_SCHEMAS.food.safeParse(data);
        if (!parsed.success) return [];
        const values = foodValues({ ...parsed.data, aiEstimated: false, photoUrl: null }, now);
        return values.loggedAt.getTime() > latest ? [] : [{ ...values, ...stamp, externalId }];
      });
      if (rows.length === 0) return 0;
      const added = await tx
        .insert(foodLogs)
        .values(rows)
        .onConflictDoNothing()
        .returning({ id: foodLogs.id });
      return added.length;
    }
    case "exercise": {
      const rows = fresh.flatMap(({ externalId, data }) => {
        const parsed = LOG_SCHEMAS.exercise.safeParse(data);
        if (!parsed.success) return [];
        const values = exerciseValues({ ...parsed.data, templateId: null }, now);
        return values.startedAt.getTime() > latest ? [] : [{ ...values, ...stamp, externalId }];
      });
      if (rows.length === 0) return 0;
      const { from, to } = windowOf(rows.map(exerciseSpan));
      const logged = await tx
        .select({
          startedAt: exerciseLogs.startedAt,
          endedAt: exerciseLogs.endedAt,
          durationMinutes: exerciseLogs.durationMinutes,
        })
        .from(exerciseLogs)
        .where(
          and(
            eq(exerciseLogs.userId, userId),
            isNull(exerciseLogs.deletedAt),
            gte(exerciseLogs.startedAt, from),
            lte(exerciseLogs.startedAt, to)
          )
        );
      const unique = withoutOverlaps(rows, exerciseSpan, logged.map(exerciseSpan));
      if (unique.length === 0) return 0;
      const added = await tx
        .insert(exerciseLogs)
        .values(unique)
        .onConflictDoNothing()
        .returning({ id: exerciseLogs.id });
      return added.length;
    }
    case "sleep": {
      const rows = fresh.flatMap(({ externalId, data }) => {
        const parsed = LOG_SCHEMAS.sleep.safeParse(data);
        if (!parsed.success) return [];
        const values = sleepValues(parsed.data, timezone);
        return values.wakeTime.getTime() > latest ? [] : [{ ...values, ...stamp, externalId }];
      });
      if (rows.length === 0) return 0;
      const { from, to } = windowOf(rows.map(sleepSpan));
      const logged = await tx
        .select({ bedtime: sleepLogs.bedtime, wakeTime: sleepLogs.wakeTime })
        .from(sleepLogs)
        .where(
          and(
            eq(sleepLogs.userId, userId),
            isNull(sleepLogs.deletedAt),
            gte(sleepLogs.bedtime, from),
            lte(sleepLogs.bedtime, to)
          )
        );
      const unique = withoutOverlaps(rows, sleepSpan, logged.map(sleepSpan));
      if (unique.length === 0) return 0;
      const added = await tx
        .insert(sleepLogs)
        .values(unique)
        .onConflictDoNothing()
        .returning({ id: sleepLogs.id });
      return added.length;
    }
  }
}

/**
 * Adds a batch to a running import. Entries imported before, or that repeat a logged workout
 * or night, are skipped, so the same batch can be sent again. Null when the import is closed.
 */
export async function addImportRecords(
  userId: string,
  id: string,
  records: ImportBatchRecord[]
): Promise<{ imported: number; skipped: number } | null> {
  const prefs = await ensureUserPreferences(userId);

  return db.transaction(async (tx) => {
    // One batch at a time per person, or two imports could add the same workout.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`import:${userId}`}))`);
    const [job] = await tx
      .select({ source: importJobs.source })
      .from(importJobs)
      .where(
        and(
          eq(importJobs.id, id),
          eq(importJobs.userId, userId),
          eq(importJobs.status, "processing")
        )
      )
      .for("update")
      .limit(1);
    if (!job) return null;

    const context = {
      userId,
      source: job.source,
      timezone: prefs.timezone,
      now: new Date(),
    };
    let imported = 0;
    for (const domain of SYNC_DOMAINS) {
      const group = records.filter((record) => record.domain === domain);
      if (group.length > 0) imported += await insertDomain(tx, context, domain, group);
    }
    const skipped = records.length - imported;

    await tx
      .update(importJobs)
      .set({
        totalRecords: sql`${importJobs.totalRecords} + ${records.length}`,
        importedRecords: sql`${importJobs.importedRecords} + ${imported}`,
        skippedRecords: sql`${importJobs.skippedRecords} + ${skipped}`,
      })
      .where(and(eq(importJobs.id, id), eq(importJobs.userId, userId)));
    return { imported, skipped };
  });
}
