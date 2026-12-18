import { and, eq, gte, inArray, isNull, lt, lte } from "drizzle-orm";
import { db } from "@/db";
import {
  exerciseLogs,
  foodLogs,
  sleepLogs,
  waterLogs,
  workoutSets,
} from "@/db/schema";
import {
  buildAnalytics,
  buildDateRange,
  rangeToDays,
  type AnalyticsRange,
} from "@/lib/health/analytics";
import { getUtcDayBounds } from "@/lib/health/dates";
import type { AnalyticsResponseDto } from "@/lib/types";
import { ensureUserPreferences } from "@/lib/user-defaults";

export async function getAnalyticsData(
  userId: string,
  range: AnalyticsRange,
  endDateStr: string,
  tzOffsetMinutes = 0
): Promise<AnalyticsResponseDto> {
  const daysCount = rangeToDays(range);
  const dates = buildDateRange(endDateStr, daysCount);
  const startDate = dates[0];

  const { start } = getUtcDayBounds(startDate, tzOffsetMinutes);
  const { end } = getUtcDayBounds(endDateStr, tzOffsetMinutes);

  const [prefs, waterRows, foodRows, exerciseRows, sleepRows] = await Promise.all([
    ensureUserPreferences(userId),
    db
      .select({
        loggedAt: waterLogs.loggedAt,
        effectiveMl: waterLogs.effectiveMl,
      })
      .from(waterLogs)
      .where(
        and(
          eq(waterLogs.userId, userId),
          isNull(waterLogs.deletedAt),
          gte(waterLogs.loggedAt, start),
          lt(waterLogs.loggedAt, end)
        )
      ),
    db
      .select({
        loggedAt: foodLogs.loggedAt,
        calories: foodLogs.calories,
        proteinG: foodLogs.proteinG,
        carbsG: foodLogs.carbsG,
        fatG: foodLogs.fatG,
        fiberG: foodLogs.fiberG,
      })
      .from(foodLogs)
      .where(
        and(
          eq(foodLogs.userId, userId),
          isNull(foodLogs.deletedAt),
          gte(foodLogs.loggedAt, start),
          lt(foodLogs.loggedAt, end)
        )
      ),
    db
      .select({
        id: exerciseLogs.id,
        startedAt: exerciseLogs.startedAt,
        durationMinutes: exerciseLogs.durationMinutes,
        caloriesBurned: exerciseLogs.caloriesBurned,
      })
      .from(exerciseLogs)
      .where(
        and(
          eq(exerciseLogs.userId, userId),
          isNull(exerciseLogs.deletedAt),
          gte(exerciseLogs.startedAt, start),
          lt(exerciseLogs.startedAt, end)
        )
      ),
    db
      .select({
        sleepDate: sleepLogs.sleepDate,
        durationMinutes: sleepLogs.durationMinutes,
        isNap: sleepLogs.isNap,
        qualityRating: sleepLogs.qualityRating,
      })
      .from(sleepLogs)
      .where(
        and(
          eq(sleepLogs.userId, userId),
          isNull(sleepLogs.deletedAt),
          gte(sleepLogs.sleepDate, startDate),
          lte(sleepLogs.sleepDate, endDateStr)
        )
      ),
  ]);

  const setsByLogId = new Map<
    string,
    { reps: number; weightKg: number; isWarmup: boolean; isPr: boolean }[]
  >();
  if (exerciseRows.length > 0) {
    const sets = await db
      .select({
        exerciseLogId: workoutSets.exerciseLogId,
        reps: workoutSets.reps,
        weightKg: workoutSets.weightKg,
        isWarmup: workoutSets.isWarmup,
        isPr: workoutSets.isPr,
      })
      .from(workoutSets)
      .where(
        and(
          eq(workoutSets.userId, userId),
          inArray(
            workoutSets.exerciseLogId,
            exerciseRows.map((row) => row.id)
          ),
          isNull(workoutSets.deletedAt)
        )
      );

    for (const s of sets) {
      const list = setsByLogId.get(s.exerciseLogId) ?? [];
      list.push(s);
      setsByLogId.set(s.exerciseLogId, list);
    }
  }

  return buildAnalytics({
    range,
    endDateStr,
    tzOffsetMinutes,
    preferences: {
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
    },
    water: waterRows,
    food: foodRows,
    exercise: exerciseRows.map((row) => ({
      ...row,
      sets: setsByLogId.get(row.id) ?? [],
    })),
    sleep: sleepRows,
  });
}
