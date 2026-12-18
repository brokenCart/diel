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
  buildCrossDomainCorrelations,
  buildDateRange,
  computeDomainStats,
  rangeToDays,
  type AnalyticsRange,
} from "@/lib/health/analytics";
import { getLocalDateStrFromTimestamp, getUtcDayBounds } from "@/lib/health/dates";
import { computeDynamicWaterGoal } from "@/lib/health/hydration";
import { computeWorkoutVolumeKg } from "@/lib/health/workouts";
import type { AnalyticsDayDto, AnalyticsResponseDto } from "@/lib/types";
import { ensureUserPreferences } from "@/lib/user-defaults";

function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
}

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

  const waterByDay = new Map<string, number>();
  for (const row of waterRows) {
    const date = getLocalDateStrFromTimestamp(row.loggedAt, tzOffsetMinutes);
    waterByDay.set(date, (waterByDay.get(date) ?? 0) + row.effectiveMl);
  }

  const foodByDay = new Map<
    string,
    { calories: number; proteinG: number; carbsG: number; fatG: number; fiberG: number }
  >();
  for (const row of foodRows) {
    const date = getLocalDateStrFromTimestamp(row.loggedAt, tzOffsetMinutes);
    const current = foodByDay.get(date) ?? {
      calories: 0,
      proteinG: 0,
      carbsG: 0,
      fatG: 0,
      fiberG: 0,
    };
    current.calories += row.calories;
    current.proteinG += row.proteinG;
    current.carbsG += row.carbsG;
    current.fatG += row.fatG;
    current.fiberG += row.fiberG;
    foodByDay.set(date, current);
  }

  const exerciseByDay = new Map<
    string,
    {
      minutes: number;
      caloriesBurned: number;
      workoutCount: number;
      volumeKg: number;
      prCount: number;
    }
  >();
  for (const row of exerciseRows) {
    const date = getLocalDateStrFromTimestamp(row.startedAt, tzOffsetMinutes);
    const sets = setsByLogId.get(row.id) ?? [];
    const volumeKg = computeWorkoutVolumeKg(sets);
    const prCount = sets.filter((s) => s.isPr).length;

    const current = exerciseByDay.get(date) ?? {
      minutes: 0,
      caloriesBurned: 0,
      workoutCount: 0,
      volumeKg: 0,
      prCount: 0,
    };
    current.minutes += row.durationMinutes;
    current.caloriesBurned += row.caloriesBurned ?? 0;
    current.workoutCount += 1;
    current.volumeKg = roundOne(current.volumeKg + volumeKg);
    current.prCount += prCount;
    exerciseByDay.set(date, current);
  }

  const sleepByDay = new Map<
    string,
    {
      mainSleepMinutes: number;
      napMinutes: number;
      qualitySum: number;
      qualityCount: number;
    }
  >();
  for (const row of sleepRows) {
    const current = sleepByDay.get(row.sleepDate) ?? {
      mainSleepMinutes: 0,
      napMinutes: 0,
      qualitySum: 0,
      qualityCount: 0,
    };
    if (row.isNap) {
      current.napMinutes += row.durationMinutes;
    } else {
      current.mainSleepMinutes += row.durationMinutes;
    }
    current.qualitySum += row.qualityRating;
    current.qualityCount += 1;
    sleepByDay.set(row.sleepDate, current);
  }

  const days: AnalyticsDayDto[] = dates.map((date) => {
    const ex = exerciseByDay.get(date);
    const food = foodByDay.get(date);
    const sleep = sleepByDay.get(date);
    const exerciseMinutes = ex?.minutes ?? 0;
    const { effectiveGoalMl } = computeDynamicWaterGoal(
      prefs.waterGoalMl,
      exerciseMinutes,
      prefs.dynamicHydrationEnabled,
      prefs.hydrationMlPerExerciseMin
    );

    return {
      date,
      waterMl: waterByDay.get(date) ?? 0,
      waterGoalMl: effectiveGoalMl,
      calories: food?.calories ?? 0,
      proteinG: roundOne(food?.proteinG ?? 0),
      carbsG: roundOne(food?.carbsG ?? 0),
      fatG: roundOne(food?.fatG ?? 0),
      fiberG: roundOne(food?.fiberG ?? 0),
      exerciseMinutes,
      caloriesBurned: ex?.caloriesBurned ?? 0,
      workoutCount: ex?.workoutCount ?? 0,
      workoutVolumeKg: ex?.volumeKg ?? 0,
      prCount: ex?.prCount ?? 0,
      sleepMinutes: sleep?.mainSleepMinutes ?? 0,
      napMinutes: sleep?.napMinutes ?? 0,
      sleepQuality:
        sleep && sleep.qualityCount > 0
          ? roundOne(sleep.qualitySum / sleep.qualityCount)
          : null,
    };
  });

  // Water goal hit rate accounts for dynamic water goals on each day.
  const waterStats = computeDomainStats(
    days.map((d) => d.waterMl),
    prefs.waterGoalMl
  );
  const dynamicWaterGoalMet = days.filter(
    (d) => d.waterMl > 0 && d.waterMl >= d.waterGoalMl
  ).length;
  waterStats.goalMetDays = dynamicWaterGoalMet;
  waterStats.goalHitRate =
    days.length > 0 ? Math.round((dynamicWaterGoalMet / days.length) * 100) : 0;

  const foodStats = computeDomainStats(
    days.map((d) => d.calories),
    prefs.calorieGoalKcal
  );
  const loggedFoodDays = days.filter(
    (d) => d.calories > 0 || d.proteinG > 0 || d.carbsG > 0 || d.fatG > 0
  );
  const foodDivisor = loggedFoodDays.length || 1;
  const avgProteinG =
    loggedFoodDays.length > 0
      ? roundOne(loggedFoodDays.reduce((s, d) => s + d.proteinG, 0) / foodDivisor)
      : 0;
  const avgCarbsG =
    loggedFoodDays.length > 0
      ? roundOne(loggedFoodDays.reduce((s, d) => s + d.carbsG, 0) / foodDivisor)
      : 0;
  const avgFatG =
    loggedFoodDays.length > 0
      ? roundOne(loggedFoodDays.reduce((s, d) => s + d.fatG, 0) / foodDivisor)
      : 0;
  const avgFiberG =
    loggedFoodDays.length > 0
      ? roundOne(loggedFoodDays.reduce((s, d) => s + d.fiberG, 0) / foodDivisor)
      : 0;

  const exerciseStats = computeDomainStats(
    days.map((d) => d.exerciseMinutes),
    prefs.exerciseGoalMinutes
  );

  const sleepStats = computeDomainStats(
    days.map((d) => d.sleepMinutes),
    prefs.sleepGoalMinutes
  );
  const qualityDays = days.filter((d) => d.sleepQuality !== null);
  const avgQuality =
    qualityDays.length > 0
      ? roundOne(
          qualityDays.reduce((s, d) => s + (d.sleepQuality ?? 0), 0) /
            qualityDays.length
        )
      : null;

  const correlations = buildCrossDomainCorrelations(days, {
    sleepGoalMinutes: prefs.sleepGoalMinutes,
    waterGoalMl: prefs.waterGoalMl,
    exerciseGoalMinutes: prefs.exerciseGoalMinutes,
  });

  return {
    range,
    startDate,
    endDate: endDateStr,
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
    days,
    summary: {
      water: waterStats,
      food: {
        ...foodStats,
        avgProteinG,
        avgCarbsG,
        avgFatG,
        avgFiberG,
      },
      exercise: {
        ...exerciseStats,
        totalWorkouts: days.reduce((s, d) => s + d.workoutCount, 0),
        totalVolumeKg: roundOne(days.reduce((s, d) => s + d.workoutVolumeKg, 0)),
        totalCaloriesBurned: days.reduce((s, d) => s + d.caloriesBurned, 0),
        totalPrs: days.reduce((s, d) => s + d.prCount, 0),
      },
      sleep: {
        ...sleepStats,
        avgQuality,
        totalNapMinutes: days.reduce((s, d) => s + d.napMinutes, 0),
      },
    },
    correlations,
  };
}
