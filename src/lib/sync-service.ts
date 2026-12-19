import { and, asc, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  exerciseLogs,
  favoriteMeals,
  foodLogs,
  sleepLogs,
  userPreferences,
  waterLogs,
  waterPresets,
  workoutSets,
  workoutTemplateExercises,
  workoutTemplates,
} from "@/db/schema";
import { recomputeExercisePrs } from "@/lib/exercise-service";
import {
  exerciseValues,
  foodValues,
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
import {
  ensureUserPreferences,
  ensureWaterPresets,
  toPublicPreferences,
} from "@/lib/user-defaults";
import {
  LOG_SCHEMAS,
  SECONDARY_SCHEMAS,
  type LogInput,
  type SecondaryInput,
  type SyncDomain,
  type SyncMutation,
} from "@/lib/validators/sync";
import type { UserPreferencesDto } from "@/lib/types";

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

async function activeTemplateExercises(
  userId: string,
  templateIds: string[],
  executor: Pick<typeof db, "select"> = db
) {
  if (templateIds.length === 0) {
    return new Map<string, (typeof workoutTemplateExercises.$inferSelect)[]>();
  }
  const rows = await executor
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

function toPreferencesDto(prefs: typeof userPreferences.$inferSelect): UserPreferencesDto {
  return toPublicPreferences(prefs);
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
    preferences: toPreferencesDto(prefs),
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
  const previousSets = await tx
    .select({ exerciseName: workoutSets.exerciseName })
    .from(workoutSets)
    .where(
      and(
        eq(workoutSets.exerciseLogId, logId),
        eq(workoutSets.userId, userId),
        isNull(workoutSets.deletedAt)
      )
    );
  await removeSets(tx, userId, logId, now);
  if (sets.length > 0) {
    await tx.insert(workoutSets).values(
      sets.map((s) => ({
        exerciseLogId: logId,
        userId,
        exerciseName: s.exerciseName,
        setNumber: s.setNumber,
        reps: s.reps,
        weightKg: s.weightKg,
        rpe: s.rpe ?? null,
        isWarmup: s.isWarmup,
        isPr: false,
        restSeconds: s.restSeconds ?? null,
      }))
    );
  }
  const affectedNames = [
    ...previousSets.map((s) => s.exerciseName),
    ...sets.map((s) => s.exerciseName),
  ];
  await recomputeExercisePrs(tx, userId, affectedNames, now);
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
        const { source: _source, ...updateValues } = values;
        void _source;
        await tx.update(foodLogs).set(updateValues)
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

async function applyPreferencesMutation(
  userId: string,
  mutation: SyncMutation
): Promise<SyncPushResult> {
  const result = SECONDARY_SCHEMAS.preferences.safeParse(mutation.data);
  if (!result.success) {
    return {
      id: mutation.id,
      status: "rejected",
      record: null,
      error: result.error.issues[0]?.message ?? "Invalid settings",
    };
  }
  await ensureUserPreferences(userId);
  const now = new Date();
  return db.transaction(async (tx) => {
    await tx
      .select({ userId: userPreferences.userId })
      .from(userPreferences)
      .where(eq(userPreferences.userId, userId))
      .for("update")
      .limit(1);

    const [updated] = await tx
      .update(userPreferences)
      .set({
        ...result.data,
        updatedAt: now,
      })
      .where(eq(userPreferences.userId, userId))
      .returning();

    return {
      id: mutation.id,
      status: "applied",
      record: toPreferencesDto(updated),
    };
  });
}

async function applyPresetMutation(
  userId: string,
  mutation: SyncMutation
): Promise<SyncPushResult> {
  const { op, id } = mutation;
  const now = new Date();
  const editedAt = clampEditedAt(mutation.editedAt, now);

  let data: SecondaryInput<"presets"> | null = null;
  if (op === "upsert") {
    const parsed = SECONDARY_SCHEMAS.presets.safeParse(mutation.data);
    if (!parsed.success) {
      const [existing] = await db
        .select()
        .from(waterPresets)
        .where(
          and(
            eq(waterPresets.id, id),
            eq(waterPresets.userId, userId),
            isNull(waterPresets.deletedAt)
          )
        )
        .limit(1);
      return {
        id,
        status: "rejected",
        record: existing
          ? (toRecord(existing) as unknown as SyncPushResult["record"])
          : null,
        error: parsed.error.issues[0]?.message ?? "Invalid preset",
      };
    }
    data = parsed.data;
  }

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({
        userId: waterPresets.userId,
        updatedAt: waterPresets.updatedAt,
        deletedAt: waterPresets.deletedAt,
        sortOrder: waterPresets.sortOrder,
      })
      .from(waterPresets)
      .where(eq(waterPresets.id, id))
      .for("update")
      .limit(1);

    if (existing && existing.userId !== userId) {
      return { id, status: "rejected", record: null, error: "Entry id is in use" };
    }

    const outcome = resolveConflict(existing?.updatedAt ?? null, editedAt);
    if (outcome === "apply") {
      if (data) {
        let sortOrder = data.sortOrder ?? existing?.sortOrder;
        if (sortOrder === undefined) {
          const current = await tx
            .select({ id: waterPresets.id })
            .from(waterPresets)
            .where(and(eq(waterPresets.userId, userId), isNull(waterPresets.deletedAt)));
          sortOrder = current.length;
        }
        const values = {
          label: data.label,
          amountMl: data.amountMl,
          beverageType: data.beverageType,
          sortOrder,
          updatedAt: now,
          deletedAt: null,
        };
        if (existing) {
          await tx
            .update(waterPresets)
            .set(values)
            .where(and(eq(waterPresets.id, id), eq(waterPresets.userId, userId)));
        } else {
          await tx.insert(waterPresets).values({ id, userId, ...values });
        }
      } else if (existing && !existing.deletedAt) {
        await tx
          .update(waterPresets)
          .set({ deletedAt: now, updatedAt: now })
          .where(and(eq(waterPresets.id, id), eq(waterPresets.userId, userId)));
      }
    }

    const [row] = await tx
      .select()
      .from(waterPresets)
      .where(
        and(
          eq(waterPresets.id, id),
          eq(waterPresets.userId, userId),
          isNull(waterPresets.deletedAt)
        )
      )
      .limit(1);

    return {
      id,
      status: outcome === "stale" ? "stale" : "applied",
      record: row ? (toRecord(row) as unknown as SyncPushResult["record"]) : null,
    };
  });
}

async function applyFavoriteMutation(
  userId: string,
  mutation: SyncMutation
): Promise<SyncPushResult> {
  const { op, id } = mutation;
  const now = new Date();
  const editedAt = clampEditedAt(mutation.editedAt, now);

  let data: SecondaryInput<"favorites"> | null = null;
  if (op === "upsert") {
    const parsed = SECONDARY_SCHEMAS.favorites.safeParse(mutation.data);
    if (!parsed.success) {
      const [existing] = await db
        .select()
        .from(favoriteMeals)
        .where(
          and(
            eq(favoriteMeals.id, id),
            eq(favoriteMeals.userId, userId),
            isNull(favoriteMeals.deletedAt)
          )
        )
        .limit(1);
      return {
        id,
        status: "rejected",
        record: existing
          ? (toRecord(existing) as unknown as SyncPushResult["record"])
          : null,
        error: parsed.error.issues[0]?.message ?? "Invalid favorite",
      };
    }
    data = parsed.data;
  }

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({
        userId: favoriteMeals.userId,
        updatedAt: favoriteMeals.updatedAt,
        deletedAt: favoriteMeals.deletedAt,
      })
      .from(favoriteMeals)
      .where(eq(favoriteMeals.id, id))
      .for("update")
      .limit(1);

    if (existing && existing.userId !== userId) {
      return { id, status: "rejected", record: null, error: "Entry id is in use" };
    }

    const outcome = resolveConflict(existing?.updatedAt ?? null, editedAt);
    if (outcome === "apply") {
      if (data) {
        const values = {
          name: data.name,
          mealType: data.mealType,
          calories: data.calories,
          proteinG: data.proteinG,
          carbsG: data.carbsG,
          fatG: data.fatG,
          fiberG: data.fiberG,
          servingSize: data.servingSize ?? null,
          servingUnit: data.servingUnit ?? null,
          updatedAt: now,
          deletedAt: null,
        };
        if (existing) {
          await tx
            .update(favoriteMeals)
            .set(values)
            .where(and(eq(favoriteMeals.id, id), eq(favoriteMeals.userId, userId)));
        } else {
          await tx.insert(favoriteMeals).values({ id, userId, ...values });
        }
      } else if (existing && !existing.deletedAt) {
        await tx
          .update(favoriteMeals)
          .set({ deletedAt: now, updatedAt: now })
          .where(and(eq(favoriteMeals.id, id), eq(favoriteMeals.userId, userId)));
      }
    }

    const [row] = await tx
      .select()
      .from(favoriteMeals)
      .where(
        and(
          eq(favoriteMeals.id, id),
          eq(favoriteMeals.userId, userId),
          isNull(favoriteMeals.deletedAt)
        )
      )
      .limit(1);

    return {
      id,
      status: outcome === "stale" ? "stale" : "applied",
      record: row ? (toRecord(row) as unknown as SyncPushResult["record"]) : null,
    };
  });
}

async function applyTemplateMutation(
  userId: string,
  mutation: SyncMutation
): Promise<SyncPushResult> {
  const { op, id } = mutation;
  const now = new Date();
  const editedAt = clampEditedAt(mutation.editedAt, now);

  let data: SecondaryInput<"templates"> | null = null;
  if (op === "upsert") {
    const parsed = SECONDARY_SCHEMAS.templates.safeParse(mutation.data);
    if (!parsed.success) {
      const [existing] = await db
        .select()
        .from(workoutTemplates)
        .where(
          and(
            eq(workoutTemplates.id, id),
            eq(workoutTemplates.userId, userId),
            isNull(workoutTemplates.deletedAt)
          )
        )
        .limit(1);
      const record = existing
        ? {
            ...toRecord(existing),
            exercises: (await activeTemplateExercises(userId, [id], db)).get(id) ?? [],
          }
        : null;
      return {
        id,
        status: "rejected",
        record: record as unknown as SyncPushResult["record"],
        error: parsed.error.issues[0]?.message ?? "Invalid template",
      };
    }
    data = parsed.data;
  }

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({
        userId: workoutTemplates.userId,
        updatedAt: workoutTemplates.updatedAt,
        deletedAt: workoutTemplates.deletedAt,
      })
      .from(workoutTemplates)
      .where(eq(workoutTemplates.id, id))
      .for("update")
      .limit(1);

    if (existing && existing.userId !== userId) {
      return { id, status: "rejected", record: null, error: "Entry id is in use" };
    }

    const outcome = resolveConflict(existing?.updatedAt ?? null, editedAt);
    if (outcome === "apply") {
      if (data) {
        const values = {
          name: data.name,
          description: data.description ?? null,
          category: data.category,
          updatedAt: now,
          deletedAt: null,
        };
        if (existing) {
          await tx
            .update(workoutTemplates)
            .set(values)
            .where(and(eq(workoutTemplates.id, id), eq(workoutTemplates.userId, userId)));
        } else {
          await tx.insert(workoutTemplates).values({ id, userId, ...values });
        }
        await tx
          .update(workoutTemplateExercises)
          .set({ deletedAt: now, updatedAt: now })
          .where(
            and(
              eq(workoutTemplateExercises.templateId, id),
              eq(workoutTemplateExercises.userId, userId),
              isNull(workoutTemplateExercises.deletedAt)
            )
          );
        await tx.insert(workoutTemplateExercises).values(
          data.exercises.map((ex, index) => ({
            templateId: id,
            userId,
            exerciseName: ex.exerciseName,
            targetSets: ex.targetSets,
            targetReps: ex.targetReps,
            targetWeightKg: ex.targetWeightKg ?? null,
            restSeconds: ex.restSeconds ?? 90,
            sortOrder: ex.sortOrder ?? index,
            updatedAt: now,
          }))
        );
      } else if (existing && !existing.deletedAt) {
        await tx
          .update(workoutTemplates)
          .set({ deletedAt: now, updatedAt: now })
          .where(and(eq(workoutTemplates.id, id), eq(workoutTemplates.userId, userId)));
        await tx
          .update(workoutTemplateExercises)
          .set({ deletedAt: now, updatedAt: now })
          .where(
            and(
              eq(workoutTemplateExercises.templateId, id),
              eq(workoutTemplateExercises.userId, userId),
              isNull(workoutTemplateExercises.deletedAt)
            )
          );
      }
    }

    const [row] = await tx
      .select()
      .from(workoutTemplates)
      .where(
        and(
          eq(workoutTemplates.id, id),
          eq(workoutTemplates.userId, userId),
          isNull(workoutTemplates.deletedAt)
        )
      )
      .limit(1);

    const record = row
      ? {
          ...toRecord(row),
          exercises: (await activeTemplateExercises(userId, [id], tx)).get(id) ?? [],
        }
      : null;

    return {
      id,
      status: outcome === "stale" ? "stale" : "applied",
      record: record as unknown as SyncPushResult["record"],
    };
  });
}

async function applyMutation(
  userId: string,
  mutation: SyncMutation
): Promise<SyncPushResult> {
  if (mutation.domain === "preferences") {
    return applyPreferencesMutation(userId, mutation);
  }
  if (mutation.domain === "presets") {
    return applyPresetMutation(userId, mutation);
  }
  if (mutation.domain === "favorites") {
    return applyFavoriteMutation(userId, mutation);
  }
  if (mutation.domain === "templates") {
    return applyTemplateMutation(userId, mutation);
  }

  const { domain, op, id } = mutation;
  const now = new Date();
  const editedAt = clampEditedAt(mutation.editedAt, now);

  let parsed: ParsedData | null = null;
  if (op === "upsert") {
    const result = LOG_SCHEMAS[domain].safeParse(mutation.data);
    if (!result.success) {
      const record = await db.transaction((tx) => readRecord(tx, domain, userId, id));
      return {
        id,
        status: "rejected",
        record,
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
        if (domain === "exercise") {
          const affectedSets = await tx
            .select({ exerciseName: workoutSets.exerciseName })
            .from(workoutSets)
            .where(
              and(
                eq(workoutSets.exerciseLogId, id),
                eq(workoutSets.userId, userId),
                isNull(workoutSets.deletedAt)
              )
            );
          await removeSets(tx, userId, id, now);
          if (affectedSets.length > 0) {
            await recomputeExercisePrs(
              tx,
              userId,
              affectedSets.map((s) => s.exerciseName),
              now
            );
          }
        }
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
