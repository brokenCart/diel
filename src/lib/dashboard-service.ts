import { and, asc, desc, eq, gte, inArray, isNull, lt } from "drizzle-orm";
import { db } from "@/db";
import {
  exerciseLogs,
  foodLogs,
  sleepLogs,
  waterLogs,
  workoutSets,
} from "@/db/schema";
import {
  addDays,
  getLocalDateStrFromTimestamp,
  getTodayDateStr,
  getWeekDates,
  getUtcDayBounds,
} from "@/lib/health/dates";
import { computeDynamicWaterGoal } from "@/lib/health/hydration";
import { computeDailyStreak } from "@/lib/health/streaks";
import { formatDuration } from "@/lib/health/units";
import { ensureUserPreferences, ensureWaterPresets } from "@/lib/user-defaults";

export async function getDashboardData(
  userId: string,
  dateStr: string,
  tzOffsetMinutes = 0
) {
  const prefs = await ensureUserPreferences(userId);
  const presets = await ensureWaterPresets(userId);
  const { start, end } = getUtcDayBounds(dateStr, tzOffsetMinutes);

  const todayStr = getTodayDateStr(tzOffsetMinutes);
  const streakWindowStartStr = addDays(todayStr, -60);
  const weekDates = getWeekDates(dateStr);
  // The selected week can predate the streak window when browsing history.
  const historyStartStr =
    weekDates[0] < streakWindowStartStr ? weekDates[0] : streakWindowStartStr;
  const { start: historyStart } = getUtcDayBounds(historyStartStr, tzOffsetMinutes);

  const [
    dayWater,
    dayFood,
    dayExercise,
    daySleep,
    recentWater,
    recentFood,
    recentExercise,
    recentSleep,
  ] = await Promise.all([
    db
      .select()
      .from(waterLogs)
      .where(
        and(
          eq(waterLogs.userId, userId),
          isNull(waterLogs.deletedAt),
          gte(waterLogs.loggedAt, start),
          lt(waterLogs.loggedAt, end)
        )
      )
      .orderBy(desc(waterLogs.loggedAt)),
    db
      .select()
      .from(foodLogs)
      .where(
        and(
          eq(foodLogs.userId, userId),
          isNull(foodLogs.deletedAt),
          gte(foodLogs.loggedAt, start),
          lt(foodLogs.loggedAt, end)
        )
      )
      .orderBy(desc(foodLogs.loggedAt)),
    db
      .select()
      .from(exerciseLogs)
      .where(
        and(
          eq(exerciseLogs.userId, userId),
          isNull(exerciseLogs.deletedAt),
          gte(exerciseLogs.startedAt, start),
          lt(exerciseLogs.startedAt, end)
        )
      )
      .orderBy(desc(exerciseLogs.startedAt)),
    db
      .select()
      .from(sleepLogs)
      .where(
        and(
          eq(sleepLogs.userId, userId),
          eq(sleepLogs.sleepDate, dateStr),
          isNull(sleepLogs.deletedAt)
        )
      )
      .orderBy(desc(sleepLogs.wakeTime)),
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
          gte(waterLogs.loggedAt, historyStart)
        )
      ),
    db
      .select({
        loggedAt: foodLogs.loggedAt,
        calories: foodLogs.calories,
      })
      .from(foodLogs)
      .where(
        and(
          eq(foodLogs.userId, userId),
          isNull(foodLogs.deletedAt),
          gte(foodLogs.loggedAt, historyStart)
        )
      ),
    db
      .select({
        startedAt: exerciseLogs.startedAt,
        durationMinutes: exerciseLogs.durationMinutes,
      })
      .from(exerciseLogs)
      .where(
        and(
          eq(exerciseLogs.userId, userId),
          isNull(exerciseLogs.deletedAt),
          gte(exerciseLogs.startedAt, historyStart)
        )
      ),
    db
      .select({
        sleepDate: sleepLogs.sleepDate,
        durationMinutes: sleepLogs.durationMinutes,
        isNap: sleepLogs.isNap,
      })
      .from(sleepLogs)
      .where(
        and(
          eq(sleepLogs.userId, userId),
          isNull(sleepLogs.deletedAt),
          gte(sleepLogs.sleepDate, historyStartStr)
        )
      ),
  ]);

  const exerciseIds = dayExercise.map((e) => e.id);
  const setsByExercise = new Map<string, (typeof workoutSets.$inferSelect)[]>();
  if (exerciseIds.length > 0) {
    const sets = await db
      .select()
      .from(workoutSets)
      .where(
        and(
          eq(workoutSets.userId, userId),
          inArray(workoutSets.exerciseLogId, exerciseIds),
          isNull(workoutSets.deletedAt)
        )
      )
      .orderBy(asc(workoutSets.setNumber));

    for (const s of sets) {
      const list = setsByExercise.get(s.exerciseLogId) ?? [];
      list.push(s);
      setsByExercise.set(s.exerciseLogId, list);
    }
  }

  const enrichedExercise = dayExercise.map((ex) => ({
    ...ex,
    sets: setsByExercise.get(ex.id) ?? [],
  }));

  // Daily totals
  const totalWaterMl = dayWater.reduce((acc, l) => acc + l.amountMl, 0);
  const effectiveWaterMl = dayWater.reduce((acc, l) => acc + l.effectiveMl, 0);

  const totalExerciseMinutes = dayExercise.reduce(
    (acc, l) => acc + l.durationMinutes,
    0
  );
  const totalCaloriesBurned = dayExercise.reduce(
    (acc, l) => acc + (l.caloriesBurned ?? 0),
    0
  );

  const waterGoal = computeDynamicWaterGoal(
    prefs.waterGoalMl,
    totalExerciseMinutes,
    prefs.dynamicHydrationEnabled,
    prefs.hydrationMlPerExerciseMin
  );

  const totalCalories = dayFood.reduce((acc, l) => acc + l.calories, 0);
  const proteinG = Math.round(dayFood.reduce((acc, l) => acc + l.proteinG, 0) * 10) / 10;
  const carbsG = Math.round(dayFood.reduce((acc, l) => acc + l.carbsG, 0) * 10) / 10;
  const fatG = Math.round(dayFood.reduce((acc, l) => acc + l.fatG, 0) * 10) / 10;
  const fiberG = Math.round(dayFood.reduce((acc, l) => acc + l.fiberG, 0) * 10) / 10;

  const mainSleepMinutes = daySleep
    .filter((s) => !s.isNap)
    .reduce((acc, s) => acc + s.durationMinutes, 0);
  const napMinutes = daySleep
    .filter((s) => s.isNap)
    .reduce((acc, s) => acc + s.durationMinutes, 0);
  const totalSleepMinutes = mainSleepMinutes + napMinutes;
  const avgSleepQuality =
    daySleep.length > 0
      ? Math.round(
          (daySleep.reduce((acc, s) => acc + s.qualityRating, 0) / daySleep.length) *
            10
        ) / 10
      : null;

  // Streaks calculation
  const exerciseByDay = new Map<string, number>();
  for (const row of recentExercise) {
    const d = getLocalDateStrFromTimestamp(row.startedAt, tzOffsetMinutes);
    exerciseByDay.set(d, (exerciseByDay.get(d) ?? 0) + row.durationMinutes);
  }

  const waterByDay = new Map<string, number>();
  for (const row of recentWater) {
    const d = getLocalDateStrFromTimestamp(row.loggedAt, tzOffsetMinutes);
    waterByDay.set(d, (waterByDay.get(d) ?? 0) + row.effectiveMl);
  }

  const waterCompletedDays: string[] = [];
  for (const [d, ml] of waterByDay.entries()) {
    const dayExMins = exerciseByDay.get(d) ?? 0;
    const { effectiveGoalMl } = computeDynamicWaterGoal(
      prefs.waterGoalMl,
      dayExMins,
      prefs.dynamicHydrationEnabled,
      prefs.hydrationMlPerExerciseMin
    );
    if (ml >= effectiveGoalMl) {
      waterCompletedDays.push(d);
    }
  }

  const caloriesByDay = new Map<string, number>();
  for (const row of recentFood) {
    const d = getLocalDateStrFromTimestamp(row.loggedAt, tzOffsetMinutes);
    caloriesByDay.set(d, (caloriesByDay.get(d) ?? 0) + row.calories);
  }
  const foodCompletedDays = new Set(caloriesByDay.keys());

  const exerciseCompletedDays: string[] = [];
  for (const [d, mins] of exerciseByDay.entries()) {
    if (mins >= prefs.exerciseGoalMinutes) {
      exerciseCompletedDays.push(d);
    }
  }

  const sleepByDay = new Map<string, number>();
  for (const row of recentSleep) {
    if (!row.isNap) {
      sleepByDay.set(
        row.sleepDate,
        (sleepByDay.get(row.sleepDate) ?? 0) + row.durationMinutes
      );
    }
  }
  const sleepCompletedDays: string[] = [];
  for (const [d, mins] of sleepByDay.entries()) {
    if (mins >= prefs.sleepGoalMinutes) {
      sleepCompletedDays.push(d);
    }
  }

  const streaks = {
    water: computeDailyStreak(waterCompletedDays, todayStr),
    food: computeDailyStreak(foodCompletedDays, todayStr),
    exercise: computeDailyStreak(exerciseCompletedDays, todayStr),
    sleep: computeDailyStreak(sleepCompletedDays, todayStr),
  };

  const week = weekDates.map((date) => {
    const exerciseMinutes = exerciseByDay.get(date) ?? 0;
    return {
      date,
      waterMl: waterByDay.get(date) ?? 0,
      waterGoalMl: computeDynamicWaterGoal(
        prefs.waterGoalMl,
        exerciseMinutes,
        prefs.dynamicHydrationEnabled,
        prefs.hydrationMlPerExerciseMin
      ).effectiveGoalMl,
      calories: caloriesByDay.get(date) ?? 0,
      exerciseMinutes,
      sleepMinutes: sleepByDay.get(date) ?? 0,
    };
  });

  // Unified chronological timeline
  const timeline = [
    ...dayWater.map((w) => ({
      id: w.id,
      domain: "water" as const,
      title: `${w.amountMl} ml (${w.beverageType})`,
      subtitle:
        w.effectiveMl !== w.amountMl
          ? `${w.effectiveMl} ml effective hydration`
          : "Hydration",
      timestamp: w.loggedAt.toISOString(),
      meta: { amountMl: w.amountMl, effectiveMl: w.effectiveMl, beverageType: w.beverageType },
    })),
    ...dayFood.map((f) => ({
      id: f.id,
      domain: "food" as const,
      title: f.name,
      subtitle: `${f.mealType} • ${f.calories} kcal`,
      timestamp: f.loggedAt.toISOString(),
      meta: { calories: f.calories, mealType: f.mealType },
    })),
    ...enrichedExercise.map((e) => ({
      id: e.id,
      domain: "exercise" as const,
      title: e.title,
      subtitle: `${e.durationMinutes} min • ${e.intensity} intensity`,
      timestamp: e.startedAt.toISOString(),
      meta: { durationMinutes: e.durationMinutes, category: e.category },
    })),
    ...daySleep.map((s) => ({
      id: s.id,
      domain: "sleep" as const,
      title: s.isNap ? "Daytime nap" : "Night sleep",
      subtitle: `${formatDuration(s.durationMinutes)} • Quality ${s.qualityRating}/5`,
      timestamp: s.wakeTime.toISOString(),
      meta: { durationMinutes: s.durationMinutes, qualityRating: s.qualityRating },
    })),
  ].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));

  return {
    date: dateStr,
    preferences: prefs,
    presets,
    summary: {
      water: {
        totalMl: totalWaterMl,
        effectiveMl: effectiveWaterMl,
        ...waterGoal,
        logs: dayWater,
      },
      food: {
        totalCalories,
        calorieGoalKcal: prefs.calorieGoalKcal,
        proteinG,
        proteinGoalG: prefs.proteinGoalG,
        carbsG,
        carbsGoalG: prefs.carbsGoalG,
        fatG,
        fatGoalG: prefs.fatGoalG,
        fiberG,
        logs: dayFood,
      },
      exercise: {
        totalMinutes: totalExerciseMinutes,
        goalMinutes: prefs.exerciseGoalMinutes,
        totalCaloriesBurned,
        sessionCount: dayExercise.length,
        logs: enrichedExercise,
      },
      sleep: {
        mainSleepMinutes,
        napMinutes,
        totalMinutes: totalSleepMinutes,
        goalMinutes: prefs.sleepGoalMinutes,
        avgQuality: avgSleepQuality,
        logs: daySleep,
      },
    },
    streaks,
    week,
    timeline,
  };
}
