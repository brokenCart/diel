import { and, asc, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  exerciseLogs,
  favoriteMeals,
  foodLogs,
  sleepLogs,
  waterLogs,
  waterPresets,
  workoutSets,
  workoutTemplateExercises,
  workoutTemplates,
} from "@/db/schema";
import { selectWorkingSets } from "@/lib/exercise-service";
import {
  exerciseValues,
  foodValues,
  setValues,
  sleepValues,
  waterValues,
} from "@/lib/health/log-values";
import {
  clampEditedAt,
  nextCursor,
  resolveConflict,
  type SyncCursor,
  type TableCursor,
} from "@/lib/health/sync";
import type { SyncPushResult } from "@/lib/sync-types";
import { ensureUserPreferences, ensureWaterPresets } from "@/lib/user-defaults";
import {
  LOG_SCHEMAS,
  type LogInput,
  type SyncDomain,
  type SyncMutation,
} from "@/lib/validators/sync";

const PAGE_SIZE = 500;

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const LOG_TABLES = {
  water: waterLogs,
  food: foodLogs,
  exercise: exerciseLogs,
  sleep: sleepLogs,
} as const;

type LogRow =
  | typeof waterLogs.$inferSelect
  | typeof foodLogs.$inferSelect
  | typeof exerciseLogs.$inferSelect
  | typeof sleepLogs.$inferSelect;

// ---------------------------------------------------------------------------
// Pull
// ---------------------------------------------------------------------------

interface SyncColumns {
  id: AnyPgColumn;
  userId: AnyPgColumn;
  updatedAt: AnyPgColumn;
  deletedAt: AnyPgColumn;
}

/**
 * Rows changed after the cursor. PostgreSQL keeps microseconds and JavaScript
 * does not, so rows are compared and ordered by whole milliseconds. Otherwise
 * the last row of a page would be returned again on every pull.
 */
function pageOf(table: SyncColumns, userId: string, cursor: TableCursor | null) {
  const changedAt = sql`date_trunc('milliseconds', ${table.updatedAt})`;
  return {
    where: and(
      eq(table.userId, userId),
      cursor
        ? and(
            gte(table.updatedAt, new Date(cursor.at)),
            sql`(${changedAt}, ${table.id}) > (${cursor.at}::timestamptz, ${cursor.id}::uuid)`
          )
        : // A first sync has nothing to delete.
          isNull(table.deletedAt)
    ),
    orderBy: [asc(changedAt), asc(table.id)] as const,
  };
}

function splitChanges<T extends { id: string; deletedAt: Date | null; userId: string }>(
  rows: T[]
) {
  return {
    upserts: rows.filter((row) => !row.deletedAt).map(toRecord),
    deletes: rows.filter((row) => row.deletedAt).map((row) => row.id),
  };
}

function toRecord<T extends { deletedAt: Date | null; userId: string }>(row: T) {
  const { userId: _userId, deletedAt: _deletedAt, ...record } = row;
  void _userId;
  void _deletedAt;
  return record;
}

function groupBy<T>(rows: T[], keyOf: (row: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  return groups;
}

async function activeSets(
  executor: Pick<typeof db, "select">,
  userId: string,
  logIds: string[]
) {
  if (logIds.length === 0) return new Map<string, (typeof workoutSets.$inferSelect)[]>();
  const rows = await executor
    .select()
    .from(workoutSets)
    .where(
      and(
        eq(workoutSets.userId, userId),
        inArray(workoutSets.exerciseLogId, logIds),
        isNull(workoutSets.deletedAt)
      )
    )
    .orderBy(asc(workoutSets.setNumber));
  return groupBy(rows, (row) => row.exerciseLogId);
}

async function activeTemplateExercises(userId: string, templateIds: string[]) {
  if (templateIds.length === 0) {
    return new Map<string, (typeof workoutTemplateExercises.$inferSelect)[]>();
  }
  const rows = await db
    .select()
    .from(workoutTemplateExercises)
    .where(
      and(
        eq(workoutTemplateExercises.userId, userId),
        inArray(workoutTemplateExercises.templateId, templateIds),
        isNull(workoutTemplateExercises.deletedAt)
      )
    )
    .orderBy(asc(workoutTemplateExercises.sortOrder));
  return groupBy(rows, (row) => row.templateId);
}

export async function pullChanges(userId: string, cursor: SyncCursor) {
  const now = new Date();
  const prefs = await ensureUserPreferences(userId);
  if (!cursor.presets) await ensureWaterPresets(userId);

  const page = {
    water: pageOf(waterLogs, userId, cursor.water),
    food: pageOf(foodLogs, userId, cursor.food),
    exercise: pageOf(exerciseLogs, userId, cursor.exercise),
    sleep: pageOf(sleepLogs, userId, cursor.sleep),
    presets: pageOf(waterPresets, userId, cursor.presets),
    favorites: pageOf(favoriteMeals, userId, cursor.favorites),
    templates: pageOf(workoutTemplates, userId, cursor.templates),
  };

  const [water, food, exercise, sleep, presets, favorites, templates] =
    await Promise.all([
      db.select().from(waterLogs).where(page.water.where)
        .orderBy(...page.water.orderBy).limit(PAGE_SIZE),
      db.select().from(foodLogs).where(page.food.where)
        .orderBy(...page.food.orderBy).limit(PAGE_SIZE),
      db.select().from(exerciseLogs).where(page.exercise.where)
        .orderBy(...page.exercise.orderBy).limit(PAGE_SIZE),
      db.select().from(sleepLogs).where(page.sleep.where)
        .orderBy(...page.sleep.orderBy).limit(PAGE_SIZE),
      db.select().from(waterPresets).where(page.presets.where)
        .orderBy(...page.presets.orderBy).limit(PAGE_SIZE),
      db.select().from(favoriteMeals).where(page.favorites.where)
        .orderBy(...page.favorites.orderBy).limit(PAGE_SIZE),
      db.select().from(workoutTemplates).where(page.templates.where)
        .orderBy(...page.templates.orderBy).limit(PAGE_SIZE),
    ]);

  const [setsByLog, exercisesByTemplate] = await Promise.all([
    activeSets(db, userId, exercise.filter((row) => !row.deletedAt).map((row) => row.id)),
    activeTemplateExercises(
      userId,
      templates.filter((row) => !row.deletedAt).map((row) => row.id)
    ),
  ]);

  const rows = { water, food, exercise, sleep, presets, favorites, templates };
  const next = nextCursor(cursor, rows, PAGE_SIZE, now);

  return {
    changes: {
      water: splitChanges(water),
      food: splitChanges(food),
      exercise: splitChanges(
        exercise.map((row) => ({ ...row, sets: setsByLog.get(row.id) ?? [] }))
      ),
      sleep: splitChanges(sleep),
      presets: splitChanges(presets),
      favorites: splitChanges(favorites),
      templates: splitChanges(
        templates.map((row) => ({
          ...row,
          exercises: exercisesByTemplate.get(row.id) ?? [],
        }))
      ),
    },
    preferences: {
      userId: prefs.userId,
      unitSystem: prefs.unitSystem,
      timezone: prefs.timezone,
      waterGoalMl: prefs.waterGoalMl,
      calorieGoalKcal: prefs.calorieGoalKcal,
      proteinGoalG: prefs.proteinGoalG,
      carbsGoalG: prefs.carbsGoalG,
      fatGoalG: prefs.fatGoalG,
      exerciseGoalMinutes: prefs.exerciseGoalMinutes,
      sleepGoalMinutes: prefs.sleepGoalMinutes,
      dynamicHydrationEnabled: prefs.dynamicHydrationEnabled,
      hydrationMlPerExerciseMin: prefs.hydrationMlPerExerciseMin,
    },
    cursor: next.cursor,
    hasMore: next.hasMore,
  };
}

// ---------------------------------------------------------------------------
// Push
// ---------------------------------------------------------------------------

/** Columns stamped on every row written by a push. */
interface WriteStamp {
  id: string;
  userId: string;
  editedAt: Date;
  updatedAt: Date;
  deletedAt: null;
}

/** A template deleted while the workout waited to sync is dropped from the workout. */
async function ownedTemplateId(
  tx: Transaction,
  userId: string,
  templateId: string | null | undefined
): Promise<string | null> {
  if (!templateId) return null;
  const [template] = await tx
    .select({ id: workoutTemplates.id })
    .from(workoutTemplates)
    .where(
      and(
        eq(workoutTemplates.id, templateId),
        eq(workoutTemplates.userId, userId),
        isNull(workoutTemplates.deletedAt)
      )
    )
    .limit(1);
  return template?.id ?? null;
}

async function removeSets(tx: Transaction, userId: string, logId: string, now: Date) {
  await tx
    .update(workoutSets)
    .set({ deletedAt: now, updatedAt: now })
    .where(
      and(
        eq(workoutSets.exerciseLogId, logId),
        eq(workoutSets.userId, userId),
        isNull(workoutSets.deletedAt)
      )
    );
}

async function replaceSets(
  tx: Transaction,
  userId: string,
  logId: string,
  sets: NonNullable<LogInput<"exercise">["sets"]>,
  now: Date
) {
  await removeSets(tx, userId, logId, now);
  if (sets.length === 0) return;
  const history = await selectWorkingSets(userId, { exceptLogId: logId, executor: tx });
  await tx
    .insert(workoutSets)
    .values(
      setValues(sets, history).map((set) => ({ ...set, exerciseLogId: logId, userId }))
    );
}

async function readRecord(
  tx: Transaction,
  domain: SyncDomain,
  userId: string,
  id: string
): Promise<SyncPushResult["record"]> {
  const table = LOG_TABLES[domain];
  const [row] = (await tx
    .select()
    .from(table)
    .where(and(eq(table.id, id), eq(table.userId, userId), isNull(table.deletedAt)))
    .limit(1)) as LogRow[];
  if (!row) return null;
  const record =
    domain === "exercise"
      ? { ...toRecord(row), sets: (await activeSets(tx, userId, [id])).get(id) ?? [] }
      : toRecord(row);
  // Dates become ISO strings when the response is serialized.
  return record as unknown as SyncPushResult["record"];
}

type ParsedData = { [D in SyncDomain]: { domain: D; data: LogInput<D> } }[SyncDomain];

async function writeUpsert(
  tx: Transaction,
  { domain, data }: ParsedData,
  stamp: WriteStamp,
  exists: boolean
) {
  const { id, userId } = stamp;

  switch (domain) {
    case "water": {
      const values = { ...stamp, ...waterValues(data, stamp.editedAt) };
      if (exists) {
        await tx.update(waterLogs).set(values)
          .where(and(eq(waterLogs.id, id), eq(waterLogs.userId, userId)));
      } else {
        await tx.insert(waterLogs).values(values);
      }
      return;
    }
    case "food": {
      const values = { ...stamp, ...foodValues(data, stamp.editedAt) };
      if (exists) {
        await tx.update(foodLogs).set(values)
          .where(and(eq(foodLogs.id, id), eq(foodLogs.userId, userId)));
        return;
      }
      await tx.insert(foodLogs).values(values);
      if (data.saveAsFavorite) {
        await tx.insert(favoriteMeals).values({
          userId,
          name: values.name,
          mealType: values.mealType,
          calories: values.calories,
          proteinG: values.proteinG,
          carbsG: values.carbsG,
          fatG: values.fatG,
          fiberG: values.fiberG,
          servingSize: values.servingSize,
          servingUnit: values.servingUnit,
        });
      }
      return;
    }
    case "exercise": {
      const templateId = await ownedTemplateId(tx, userId, data.templateId);
      const values = {
        ...stamp,
        ...exerciseValues(data, stamp.editedAt),
        templateId,
      };
      if (exists) {
        await tx.update(exerciseLogs).set(values)
          .where(and(eq(exerciseLogs.id, id), eq(exerciseLogs.userId, userId)));
      } else {
        await tx.insert(exerciseLogs).values(values);
      }
      await replaceSets(tx, userId, id, data.sets ?? [], stamp.updatedAt);
      return;
    }
    case "sleep": {
      const prefs = data.timezone ? null : await ensureUserPreferences(userId);
      const values = { ...stamp, ...sleepValues(data, prefs?.timezone ?? "UTC") };
      if (exists) {
        await tx.update(sleepLogs).set(values)
          .where(and(eq(sleepLogs.id, id), eq(sleepLogs.userId, userId)));
      } else {
        await tx.insert(sleepLogs).values(values);
      }
    }
  }
}

async function applyMutation(
  userId: string,
  mutation: SyncMutation
): Promise<SyncPushResult> {
  const { domain, op, id } = mutation;
  const now = new Date();
  const editedAt = clampEditedAt(mutation.editedAt, now);

  let parsed: ParsedData | null = null;
  if (op === "upsert") {
    const result = LOG_SCHEMAS[domain].safeParse(mutation.data);
    if (!result.success) {
      return {
        id,
        status: "rejected",
        record: null,
        error: result.error.issues[0]?.message ?? "Invalid entry",
      };
    }
    parsed = { domain, data: result.data } as ParsedData;
  }

  return db.transaction(async (tx) => {
    const table = LOG_TABLES[domain];
    const [existing] = await tx
      .select({
        userId: table.userId,
        editedAt: table.editedAt,
        deletedAt: table.deletedAt,
      })
      .from(table)
      .where(eq(table.id, id))
      .for("update")
      .limit(1);

    if (existing && existing.userId !== userId) {
      return { id, status: "rejected", record: null, error: "Entry id is in use" };
    }

    const outcome = resolveConflict(existing?.editedAt ?? null, editedAt);
    if (outcome === "apply") {
      if (parsed) {
        await writeUpsert(
          tx,
          parsed,
          { id, userId, editedAt, updatedAt: now, deletedAt: null },
          Boolean(existing)
        );
      } else if (existing && !existing.deletedAt) {
        await tx
          .update(table)
          .set({ deletedAt: now, updatedAt: now, editedAt })
          .where(and(eq(table.id, id), eq(table.userId, userId)));
        if (domain === "exercise") await removeSets(tx, userId, id, now);
      }
    }

    return {
      id,
      status: outcome === "stale" ? "stale" : "applied",
      record: await readRecord(tx, domain, userId, id),
    };
  });
}

/** Applies queued changes in order. One failing entry does not stop the rest. */
export async function pushMutations(
  userId: string,
  mutations: SyncMutation[]
): Promise<SyncPushResult[]> {
  const results: SyncPushResult[] = [];
  for (const mutation of mutations) {
    try {
      results.push(await applyMutation(userId, mutation));
    } catch (err) {
      console.error("Sync mutation failed", mutation.domain, mutation.op, err);
      results.push({
        id: mutation.id,
        status: "failed",
        record: null,
        error: "Could not save entry",
      });
    }
  }
  return results;
}
