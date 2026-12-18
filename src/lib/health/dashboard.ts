import {
  addDays,
  getLocalDateStrFromTimestamp,
  getWeekDates,
} from "@/lib/health/dates";
import { computeDynamicWaterGoal } from "@/lib/health/hydration";
import { computeDailyStreak } from "@/lib/health/streaks";
import { formatDuration } from "@/lib/health/units";

const STREAK_WINDOW_DAYS = 60;

type Timestamp = Date | string;

interface GoalPreferences {
  waterGoalMl: number;
  calorieGoalKcal: number;
  proteinGoalG: number;
  carbsGoalG: number;
  fatGoalG: number;
  exerciseGoalMinutes: number;
  sleepGoalMinutes: number;
  dynamicHydrationEnabled: boolean;
  hydrationMlPerExerciseMin: number;
}

interface WaterRow {
  id: string;
  amountMl: number;
  effectiveMl: number;
  beverageType: string;
  loggedAt: Timestamp;
}

interface FoodRow {
  id: string;
  name: string;
  mealType: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  loggedAt: Timestamp;
}

interface ExerciseRow {
  id: string;
  title: string;
  category: string;
  intensity: string;
  durationMinutes: number;
  caloriesBurned: number | null;
  startedAt: Timestamp;
}

interface SleepRow {
  id: string;
  sleepDate: string;
  wakeTime: Timestamp;
  durationMinutes: number;
  isNap: boolean;
  qualityRating: number | null;
}

/**
 * First local date a dashboard needs entries from. The selected week can
 * predate the streak window when browsing history.
 */
export function getDashboardHistoryStart(dateStr: string, todayStr: string): string {
  const streakStart = addDays(todayStr, -STREAK_WINDOW_DAYS);
  const weekStart = getWeekDates(dateStr)[0];
  return weekStart < streakStart ? weekStart : streakStart;
}

function toIso(value: Timestamp): string {
  return new Date(value).toISOString();
}

function sumBy<T>(rows: readonly T[], pick: (row: T) => number): number {
  return rows.reduce((total, row) => total + pick(row), 0);
}

function sumGrams<T>(rows: readonly T[], pick: (row: T) => number): number {
  return Math.round(sumBy(rows, pick) * 10) / 10;
}

function totalsByDay<T>(
  rows: readonly T[],
  dayOf: (row: T) => string,
  pick: (row: T) => number
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const day = dayOf(row);
    totals.set(day, (totals.get(day) ?? 0) + pick(row));
  }
  return totals;
}

function daysWhere(
  totals: Map<string, number>,
  done: (total: number, day: string) => boolean
): string[] {
  return [...totals].filter(([day, total]) => done(total, day)).map(([day]) => day);
}

/**
 * Builds one day's dashboard. The server runs it on database rows and the
 * client on its offline copy, so both show the same numbers.
 *
 * `day` holds the selected day's entries, newest first. `recent` holds all
 * entries since `getDashboardHistoryStart`.
 */
export function buildDashboard<
  Prefs extends GoalPreferences,
  Preset,
  Water extends WaterRow,
  Food extends FoodRow,
  Exercise extends ExerciseRow,
  Sleep extends SleepRow,
>({
  dateStr,
  todayStr,
  tzOffsetMinutes,
  preferences: prefs,
  presets,
  day,
  recent,
}: {
  dateStr: string;
  todayStr: string;
  tzOffsetMinutes: number;
  preferences: Prefs;
  presets: Preset[];
  day: { water: Water[]; food: Food[]; exercise: Exercise[]; sleep: Sleep[] };
  recent: {
    water: Pick<WaterRow, "loggedAt" | "effectiveMl">[];
    food: Pick<FoodRow, "loggedAt" | "calories">[];
    exercise: Pick<ExerciseRow, "startedAt" | "durationMinutes">[];
    sleep: Pick<SleepRow, "sleepDate" | "durationMinutes" | "isNap">[];
  };
}) {
  const localDate = (value: Timestamp) =>
    getLocalDateStrFromTimestamp(new Date(value), tzOffsetMinutes);
  const waterGoalFor = (exerciseMinutes: number) =>
    computeDynamicWaterGoal(
      prefs.waterGoalMl,
      exerciseMinutes,
      prefs.dynamicHydrationEnabled,
      prefs.hydrationMlPerExerciseMin
    );

  const exerciseMinutes = sumBy(day.exercise, (row) => row.durationMinutes);
  const ratedSleep = day.sleep.filter((row) => row.qualityRating !== null);
  const mainSleepMinutes = sumBy(
    day.sleep.filter((row) => !row.isNap),
    (row) => row.durationMinutes
  );
  const napMinutes = sumBy(
    day.sleep.filter((row) => row.isNap),
    (row) => row.durationMinutes
  );

  const waterByDay = totalsByDay(
    recent.water,
    (row) => localDate(row.loggedAt),
    (row) => row.effectiveMl
  );
  const caloriesByDay = totalsByDay(
    recent.food,
    (row) => localDate(row.loggedAt),
    (row) => row.calories
  );
  const exerciseByDay = totalsByDay(
    recent.exercise,
    (row) => localDate(row.startedAt),
    (row) => row.durationMinutes
  );
  const sleepByDay = totalsByDay(
    recent.sleep.filter((row) => !row.isNap),
    (row) => row.sleepDate,
    (row) => row.durationMinutes
  );

  const streaks = {
    water: computeDailyStreak(
      daysWhere(
        waterByDay,
        (ml, date) => ml >= waterGoalFor(exerciseByDay.get(date) ?? 0).effectiveGoalMl
      ),
      todayStr
    ),
    food: computeDailyStreak(caloriesByDay.keys(), todayStr),
    exercise: computeDailyStreak(
      daysWhere(exerciseByDay, (minutes) => minutes >= prefs.exerciseGoalMinutes),
      todayStr
    ),
    sleep: computeDailyStreak(
      daysWhere(sleepByDay, (minutes) => minutes >= prefs.sleepGoalMinutes),
      todayStr
    ),
  };

  const week = getWeekDates(dateStr).map((date) => {
    const minutes = exerciseByDay.get(date) ?? 0;
    return {
      date,
      waterMl: waterByDay.get(date) ?? 0,
      waterGoalMl: waterGoalFor(minutes).effectiveGoalMl,
      calories: caloriesByDay.get(date) ?? 0,
      exerciseMinutes: minutes,
      sleepMinutes: sleepByDay.get(date) ?? 0,
    };
  });

  const timeline = [
    ...day.water.map((w) => ({
      id: w.id,
      domain: "water" as const,
      title: `${w.amountMl} ml (${w.beverageType})`,
      subtitle:
        w.effectiveMl !== w.amountMl
          ? `${w.effectiveMl} ml effective hydration`
          : "Hydration",
      timestamp: toIso(w.loggedAt),
      meta: {
        amountMl: w.amountMl,
        effectiveMl: w.effectiveMl,
        beverageType: w.beverageType,
      },
    })),
    ...day.food.map((f) => ({
      id: f.id,
      domain: "food" as const,
      title: f.name,
      subtitle: `${f.mealType} • ${f.calories} kcal`,
      timestamp: toIso(f.loggedAt),
      meta: { calories: f.calories, mealType: f.mealType },
    })),
    ...day.exercise.map((e) => ({
      id: e.id,
      domain: "exercise" as const,
      title: e.title,
      subtitle: `${e.durationMinutes} min • ${e.intensity} intensity`,
      timestamp: toIso(e.startedAt),
      meta: { durationMinutes: e.durationMinutes, category: e.category },
    })),
    ...day.sleep.map((s) => ({
      id: s.id,
      domain: "sleep" as const,
      title: s.isNap ? "Daytime nap" : "Night sleep",
      subtitle:
        s.qualityRating === null
          ? formatDuration(s.durationMinutes)
          : `${formatDuration(s.durationMinutes)} • Quality ${s.qualityRating}/5`,
      timestamp: toIso(s.wakeTime),
      meta: { durationMinutes: s.durationMinutes, qualityRating: s.qualityRating },
    })),
  ].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));

  return {
    date: dateStr,
    preferences: prefs,
    presets,
    summary: {
      water: {
        totalMl: sumBy(day.water, (row) => row.amountMl),
        effectiveMl: sumBy(day.water, (row) => row.effectiveMl),
        ...waterGoalFor(exerciseMinutes),
        logs: day.water,
      },
      food: {
        totalCalories: sumBy(day.food, (row) => row.calories),
        calorieGoalKcal: prefs.calorieGoalKcal,
        proteinG: sumGrams(day.food, (row) => row.proteinG),
        proteinGoalG: prefs.proteinGoalG,
        carbsG: sumGrams(day.food, (row) => row.carbsG),
        carbsGoalG: prefs.carbsGoalG,
        fatG: sumGrams(day.food, (row) => row.fatG),
        fatGoalG: prefs.fatGoalG,
        fiberG: sumGrams(day.food, (row) => row.fiberG),
        logs: day.food,
      },
      exercise: {
        totalMinutes: exerciseMinutes,
        goalMinutes: prefs.exerciseGoalMinutes,
        totalCaloriesBurned: sumBy(day.exercise, (row) => row.caloriesBurned ?? 0),
        sessionCount: day.exercise.length,
        logs: day.exercise,
      },
      sleep: {
        mainSleepMinutes,
        napMinutes,
        totalMinutes: mainSleepMinutes + napMinutes,
        goalMinutes: prefs.sleepGoalMinutes,
        avgQuality:
          ratedSleep.length > 0
            ? Math.round(
                (sumBy(ratedSleep, (row) => row.qualityRating ?? 0) / ratedSleep.length) * 10
              ) / 10
            : null,
        logs: day.sleep,
      },
    },
    streaks,
    week,
    timeline,
  };
}
