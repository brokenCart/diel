import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { exerciseLibrary, userPreferences, waterPresets } from "@/db/schema";
import { APP_CONFIG, DEFAULT_WATER_PRESETS } from "@/lib/config";
import { DEFAULT_EXERCISE_LIBRARY } from "@/lib/health/exercises";
import type { UserPreferencesDto } from "@/lib/types";

/** Projects a DB preferences row to public fields, stripping encrypted secrets. */
export function toPublicPreferences(
  prefs: typeof userPreferences.$inferSelect
): UserPreferencesDto {
  return {
    userId: prefs.userId,
    unitSystem: prefs.unitSystem === "imperial" ? "imperial" : "metric",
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
  };
}

export async function ensureUserPreferences(userId: string) {
  const existing = await db.query.userPreferences?.findFirst?.({
    where: eq(userPreferences.userId, userId),
  });

  if (existing) {
    return existing;
  }

  const [created] = await db
    .insert(userPreferences)
    .values({
      userId,
      ...APP_CONFIG.defaultGoals,
    })
    .onConflictDoNothing()
    .returning();

  if (created) return created;

  const [refetched] = await db
    .select()
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId))
    .limit(1);

  return refetched;
}

export async function ensureWaterPresets(userId: string) {
  const selectActivePresets = (executor: Pick<typeof db, "select">) =>
    executor
      .select()
      .from(waterPresets)
      .where(and(eq(waterPresets.userId, userId), isNull(waterPresets.deletedAt)))
      .orderBy(asc(waterPresets.sortOrder));

  const hasAnyPreset = (executor: Pick<typeof db, "select">) =>
    executor
      .select({ id: waterPresets.id })
      .from(waterPresets)
      .where(eq(waterPresets.userId, userId))
      .limit(1);

  if ((await hasAnyPreset(db)).length > 0) {
    return selectActivePresets(db);
  }

  // A new user's first page load sends several requests at once. The lock makes
  // them take turns, so only the first one inserts the defaults.
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${`water_presets:${userId}`}))`
    );
    if ((await hasAnyPreset(tx)).length > 0) return selectActivePresets(tx);

    return tx
      .insert(waterPresets)
      .values(
        DEFAULT_WATER_PRESETS.map((preset) => ({
          userId,
          label: preset.label,
          amountMl: preset.amountMl,
          beverageType: preset.beverageType,
          sortOrder: preset.sortOrder,
        }))
      )
      .returning();
  });
}

export async function ensureSeededExerciseLibrary(): Promise<void> {
  const existing = await db
    .select({ id: exerciseLibrary.id })
    .from(exerciseLibrary)
    .where(
      and(
        isNull(exerciseLibrary.userId),
        eq(exerciseLibrary.isCustom, false),
        isNull(exerciseLibrary.deletedAt)
      )
    )
    .limit(1);

  if (existing.length > 0) {
    return;
  }

  await db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext('exercise_library:global'))`
    );
    const rechecked = await tx
      .select({ id: exerciseLibrary.id })
      .from(exerciseLibrary)
      .where(
        and(
          isNull(exerciseLibrary.userId),
          eq(exerciseLibrary.isCustom, false),
          isNull(exerciseLibrary.deletedAt)
        )
      )
      .limit(1);

    if (rechecked.length > 0) return;

    await tx.insert(exerciseLibrary).values(
      DEFAULT_EXERCISE_LIBRARY.map((item) => ({
        userId: null,
        name: item.name,
        category: item.category,
        muscleGroup: item.muscleGroup,
        equipment: item.equipment,
        isCustom: false,
      }))
    );
  });
}
