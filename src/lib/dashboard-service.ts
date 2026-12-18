import { and, asc, desc, eq, gte, inArray, isNull, lt } from "drizzle-orm";
import { db } from "@/db";
import {
  exerciseLogs,
  foodLogs,
  sleepLogs,
  waterLogs,
  workoutSets,
} from "@/db/schema";
import { buildDashboard, getDashboardHistoryStart } from "@/lib/health/dashboard";
import { getTodayDateStr, getUtcDayBounds } from "@/lib/health/dates";
import {
  ensureUserPreferences,
  ensureWaterPresets,
  toPublicPreferences,
} from "@/lib/user-defaults";

export async function getDashboardData(
  userId: string,
  dateStr: string,
  tzOffsetMinutes = 0
) {
  const prefs = await ensureUserPreferences(userId);
  const presets = await ensureWaterPresets(userId);
  const { start, end } = getUtcDayBounds(dateStr, tzOffsetMinutes);

  const todayStr = getTodayDateStr(tzOffsetMinutes);
  const historyStartStr = getDashboardHistoryStart(dateStr, todayStr);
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

  return buildDashboard({
    dateStr,
    todayStr,
    tzOffsetMinutes,
    preferences: toPublicPreferences(prefs),
    presets,
    day: {
      water: dayWater,
      food: dayFood,
      exercise: enrichedExercise,
      sleep: daySleep,
    },
    recent: {
      water: recentWater,
      food: recentFood,
      exercise: recentExercise,
      sleep: recentSleep,
    },
  });
}
