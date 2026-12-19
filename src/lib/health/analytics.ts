import type { AnalyticsResponseDto, UserPreferencesDto } from "@/lib/types";
import { addDays, getLocalDateStrFromTimestamp } from "./dates";
import { computeDynamicWaterGoal } from "./hydration";
import { computeWorkoutVolumeKg } from "./workouts";

export const ANALYTICS_RANGES = ["7d", "30d", "90d"] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

export interface AnalyticsDayInput {
  date: string;
  waterMl: number;
  waterGoalMl: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  exerciseMinutes: number;
  caloriesBurned: number;
  workoutCount: number;
  workoutVolumeKg: number;
  prCount: number;
  sleepMinutes: number;
  napMinutes: number;
  sleepQuality: number | null;
}

export interface DomainTrendStats {
  total: number;
  loggedDays: number;
  totalDays: number;
  average: number;
  overallAverage: number;
  goalMetDays: number;
  goalHitRate: number;
  best: number;
  goal: number;
  trendDeltaPct: number | null;
}

export interface CorrelationStats {
  r: number | null;
  slope: number | null;
  intercept: number | null;
  strength: "strong" | "moderate" | "weak" | "none";
  direction: "positive" | "negative" | "neutral";
  sampleSize: number;
}

export type CorrelationMetricKind =
  | "sleep_hours"
  | "sleep_quality"
  | "minutes"
  | "volume_kg"
  | "volume_ml";

export interface CorrelationPoint {
  date: string;
  x: number;
  y: number;
}

export interface CorrelationBucket {
  label: string;
  averageY: number | null;
  count: number;
}

export interface CorrelationInsight {
  id: "sleep_vs_workout" | "sleep_quality_vs_exercise" | "hydration_vs_exercise";
  title: string;
  xLabel: string;
  yLabel: string;
  xMetric: CorrelationMetricKind;
  yMetric: CorrelationMetricKind;
  stats: CorrelationStats;
  points: CorrelationPoint[];
  buckets: CorrelationBucket[];
}

export function rangeToDays(range: AnalyticsRange): number {
  switch (range) {
    case "7d":
      return 7;
    case "90d":
      return 90;
    case "30d":
    default:
      return 30;
  }
}

export function buildDateRange(endDateStr: string, days: number): string[] {
  const safeDays = Math.max(1, Math.round(days));
  const start = addDays(endDateStr, -(safeDays - 1));
  return Array.from({ length: safeDays }, (_, index) => addDays(start, index));
}

function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
}

function loggedMean(values: number[]): number | null {
  const logged = values.filter((v) => v > 0);
  if (logged.length === 0) return null;
  return logged.reduce((sum, v) => sum + v, 0) / logged.length;
}

export function computeDomainStats(values: number[], goal: number): DomainTrendStats {
  const totalDays = values.length;
  const total = roundOne(values.reduce((sum, v) => sum + Math.max(0, v), 0));
  const logged = values.filter((v) => v > 0);
  const loggedDays = logged.length;
  const average = loggedDays > 0 ? roundOne(total / loggedDays) : 0;
  const overallAverage = totalDays > 0 ? roundOne(total / totalDays) : 0;
  const goalMetDays =
    goal > 0 ? values.filter((v) => v > 0 && v >= goal).length : 0;
  const goalHitRate = totalDays > 0 ? Math.round((goalMetDays / totalDays) * 100) : 0;
  const best = loggedDays > 0 ? roundOne(Math.max(...logged)) : 0;

  let trendDeltaPct: number | null = null;
  if (totalDays >= 4) {
    const mid = Math.floor(totalDays / 2);
    const firstMean = loggedMean(values.slice(0, mid));
    const secondMean = loggedMean(values.slice(mid));
    if (firstMean !== null && secondMean !== null && firstMean > 0) {
      trendDeltaPct = Math.round(((secondMean - firstMean) / firstMean) * 100);
    }
  }

  return {
    total,
    loggedDays,
    totalDays,
    average,
    overallAverage,
    goalMetDays,
    goalHitRate,
    best,
    goal,
    trendDeltaPct,
  };
}

export function computePearsonCorrelation(
  points: { x: number; y: number }[]
): CorrelationStats {
  const sampleSize = points.length;
  if (sampleSize < 3) {
    return {
      r: null,
      slope: null,
      intercept: null,
      strength: "none",
      direction: "neutral",
      sampleSize,
    };
  }

  let sumX = 0;
  let sumY = 0;
  for (const pt of points) {
    sumX += pt.x;
    sumY += pt.y;
  }
  const meanX = sumX / sampleSize;
  const meanY = sumY / sampleSize;

  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const pt of points) {
    const dx = pt.x - meanX;
    const dy = pt.y - meanY;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }

  if (sxx <= 1e-12 || syy <= 1e-12) {
    return {
      r: null,
      slope: null,
      intercept: null,
      strength: "none",
      direction: "neutral",
      sampleSize,
    };
  }

  const rawR = Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy)));
  const r = Math.round(rawR * 100) / 100;
  const slope = Math.round((sxy / sxx) * 1000) / 1000;
  const intercept = Math.round((meanY - (sxy / sxx) * meanX) * 100) / 100;

  const absR = Math.abs(r);
  const strength =
    absR >= 0.6 ? "strong" : absR >= 0.3 ? "moderate" : absR >= 0.15 ? "weak" : "none";
  const direction = r >= 0.15 ? "positive" : r <= -0.15 ? "negative" : "neutral";

  return {
    r,
    slope,
    intercept,
    strength,
    direction,
    sampleSize,
  };
}

function averageOrNull(values: number[]): number | null {
  if (values.length === 0) return null;
  return roundOne(values.reduce((sum, v) => sum + v, 0) / values.length);
}

export function buildCrossDomainCorrelations(
  days: AnalyticsDayInput[],
  goals: {
    sleepGoalMinutes: number;
    waterGoalMl: number;
    exerciseGoalMinutes: number;
  }
): CorrelationInsight[] {
  // 1. Sleep duration vs. same-date workout output (sleepDate is wake-up date).
  const allSleepWorkoutDays = days.filter(
    (d) => d.sleepMinutes > 0 && d.exerciseMinutes > 0
  );
  const useVolumeForSleep =
    allSleepWorkoutDays.filter((d) => d.workoutVolumeKg > 0).length >= 3;
  const sleepWorkoutDays = useVolumeForSleep
    ? allSleepWorkoutDays.filter((d) => d.workoutVolumeKg > 0)
    : allSleepWorkoutDays;
  const sleepWorkoutPoints: CorrelationPoint[] = sleepWorkoutDays.map((d) => ({
    date: d.date,
    x: roundOne(d.sleepMinutes / 60),
    y: useVolumeForSleep ? d.workoutVolumeKg : d.exerciseMinutes,
  }));
  const metSleepGoal = sleepWorkoutDays
    .filter((d) => d.sleepMinutes >= goals.sleepGoalMinutes)
    .map((d) => (useVolumeForSleep ? d.workoutVolumeKg : d.exerciseMinutes));
  const underSleepGoal = sleepWorkoutDays
    .filter((d) => d.sleepMinutes < goals.sleepGoalMinutes)
    .map((d) => (useVolumeForSleep ? d.workoutVolumeKg : d.exerciseMinutes));

  const sleepVsWorkout: CorrelationInsight = {
    id: "sleep_vs_workout",
    title: useVolumeForSleep ? "Sleep vs. workout volume" : "Sleep vs. active time",
    xLabel: "Sleep",
    yLabel: useVolumeForSleep ? "Volume" : "Active time",
    xMetric: "sleep_hours",
    yMetric: useVolumeForSleep ? "volume_kg" : "minutes",
    stats: computePearsonCorrelation(sleepWorkoutPoints),
    points: sleepWorkoutPoints,
    buckets: [
      {
        label: "Met sleep goal",
        averageY: averageOrNull(metSleepGoal),
        count: metSleepGoal.length,
      },
      {
        label: "Under sleep goal",
        averageY: averageOrNull(underSleepGoal),
        count: underSleepGoal.length,
      },
    ],
  };

  // 2. Sleep quality vs. workout output.
  const allQualityDays = days.filter(
    (d) => d.sleepQuality !== null && d.exerciseMinutes > 0
  );
  const useVolumeForQuality =
    allQualityDays.filter((d) => d.workoutVolumeKg > 0).length >= 3;
  const qualityDays = useVolumeForQuality
    ? allQualityDays.filter((d) => d.workoutVolumeKg > 0)
    : allQualityDays;
  const qualityPoints: CorrelationPoint[] = qualityDays.map((d) => ({
    date: d.date,
    x: d.sleepQuality ?? 0,
    y: useVolumeForQuality ? d.workoutVolumeKg : d.exerciseMinutes,
  }));
  const highQuality = qualityDays
    .filter((d) => (d.sleepQuality ?? 0) >= 4)
    .map((d) => (useVolumeForQuality ? d.workoutVolumeKg : d.exerciseMinutes));
  const lowerQuality = qualityDays
    .filter((d) => (d.sleepQuality ?? 0) < 4)
    .map((d) => (useVolumeForQuality ? d.workoutVolumeKg : d.exerciseMinutes));

  const qualityVsExercise: CorrelationInsight = {
    id: "sleep_quality_vs_exercise",
    title: "Sleep quality vs. workout output",
    xLabel: "Sleep quality",
    yLabel: useVolumeForQuality ? "Volume" : "Active time",
    xMetric: "sleep_quality",
    yMetric: useVolumeForQuality ? "volume_kg" : "minutes",
    stats: computePearsonCorrelation(qualityPoints),
    points: qualityPoints,
    buckets: [
      {
        label: "4 to 5 stars",
        averageY: averageOrNull(highQuality),
        count: highQuality.length,
      },
      {
        label: "1 to 3 stars",
        averageY: averageOrNull(lowerQuality),
        count: lowerQuality.length,
      },
    ],
  };

  // 3. Hydration vs. exercise duration.
  const hydrationDays = days.filter((d) => d.waterMl > 0);
  const hydrationPoints: CorrelationPoint[] = hydrationDays.map((d) => ({
    date: d.date,
    x: d.exerciseMinutes,
    y: d.waterMl,
  }));
  const workoutHydration = hydrationDays
    .filter((d) => d.exerciseMinutes > 0)
    .map((d) => d.waterMl);
  const restHydration = hydrationDays
    .filter((d) => d.exerciseMinutes === 0)
    .map((d) => d.waterMl);

  const hydrationVsExercise: CorrelationInsight = {
    id: "hydration_vs_exercise",
    title: "Hydration vs. exercise",
    xLabel: "Active time",
    yLabel: "Water",
    xMetric: "minutes",
    yMetric: "volume_ml",
    stats: computePearsonCorrelation(hydrationPoints),
    points: hydrationPoints,
    buckets: [
      {
        label: "Workout days",
        averageY: averageOrNull(workoutHydration),
        count: workoutHydration.length,
      },
      {
        label: "Rest days",
        averageY: averageOrNull(restHydration),
        count: restHydration.length,
      },
    ],
  };

  return [sleepVsWorkout, qualityVsExercise, hydrationVsExercise];
}

export interface BuildAnalyticsInput {
  range: AnalyticsRange;
  endDateStr: string;
  tzOffsetMinutes?: number;
  preferences: UserPreferencesDto;
  water: { loggedAt: string | Date; effectiveMl: number }[];
  food: {
    loggedAt: string | Date;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
  }[];
  exercise: {
    startedAt: string | Date;
    durationMinutes: number;
    caloriesBurned: number | null;
    sets: { reps: number; weightKg: number; isWarmup: boolean; isPr: boolean }[];
  }[];
  sleep: {
    sleepDate: string;
    durationMinutes: number;
    isNap: boolean;
    qualityRating: number | null;
  }[];
}

function toTimestamp(value: string | Date): Date {
  return value instanceof Date ? value : new Date(value);
}

export function buildAnalytics(input: BuildAnalyticsInput): AnalyticsResponseDto {
  const { range, endDateStr, preferences } = input;
  const tzOffsetMinutes = input.tzOffsetMinutes ?? 0;
  const dates = buildDateRange(endDateStr, rangeToDays(range));
  const startDate = dates[0];

  const waterByDay = new Map<string, number>();
  for (const row of input.water) {
    const date = getLocalDateStrFromTimestamp(toTimestamp(row.loggedAt), tzOffsetMinutes);
    waterByDay.set(date, (waterByDay.get(date) ?? 0) + row.effectiveMl);
  }

  const foodByDay = new Map<
    string,
    { calories: number; proteinG: number; carbsG: number; fatG: number; fiberG: number }
  >();
  for (const row of input.food) {
    const date = getLocalDateStrFromTimestamp(toTimestamp(row.loggedAt), tzOffsetMinutes);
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
  for (const row of input.exercise) {
    const date = getLocalDateStrFromTimestamp(toTimestamp(row.startedAt), tzOffsetMinutes);
    const volumeKg = computeWorkoutVolumeKg(row.sets);
    const prCount = row.sets.filter((s) => s.isPr).length;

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
  for (const row of input.sleep) {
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
    if (row.qualityRating !== null) {
      current.qualitySum += row.qualityRating;
      current.qualityCount += 1;
    }
    sleepByDay.set(row.sleepDate, current);
  }

  const days: AnalyticsDayInput[] = dates.map((date) => {
    const ex = exerciseByDay.get(date);
    const food = foodByDay.get(date);
    const sleep = sleepByDay.get(date);
    const exerciseMinutes = ex?.minutes ?? 0;
    const { effectiveGoalMl } = computeDynamicWaterGoal(
      preferences.waterGoalMl,
      exerciseMinutes,
      preferences.dynamicHydrationEnabled,
      preferences.hydrationMlPerExerciseMin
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
    preferences.waterGoalMl
  );
  const dynamicWaterGoalMet = days.filter(
    (d) => d.waterMl > 0 && d.waterMl >= d.waterGoalMl
  ).length;
  waterStats.goalMetDays = dynamicWaterGoalMet;
  waterStats.goalHitRate =
    days.length > 0 ? Math.round((dynamicWaterGoalMet / days.length) * 100) : 0;

  const foodStats = computeDomainStats(
    days.map((d) => d.calories),
    preferences.calorieGoalKcal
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
    preferences.exerciseGoalMinutes
  );

  const sleepStats = computeDomainStats(
    days.map((d) => d.sleepMinutes),
    preferences.sleepGoalMinutes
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
    sleepGoalMinutes: preferences.sleepGoalMinutes,
    waterGoalMl: preferences.waterGoalMl,
    exerciseGoalMinutes: preferences.exerciseGoalMinutes,
  });

  return {
    range,
    startDate,
    endDate: endDateStr,
    preferences: {
      userId: preferences.userId,
      unitSystem: preferences.unitSystem === "imperial" ? "imperial" : "metric",
      timezone: preferences.timezone,
      waterGoalMl: preferences.waterGoalMl,
      calorieGoalKcal: preferences.calorieGoalKcal,
      proteinGoalG: preferences.proteinGoalG,
      carbsGoalG: preferences.carbsGoalG,
      fatGoalG: preferences.fatGoalG,
      exerciseGoalMinutes: preferences.exerciseGoalMinutes,
      sleepGoalMinutes: preferences.sleepGoalMinutes,
      dynamicHydrationEnabled: preferences.dynamicHydrationEnabled,
      hydrationMlPerExerciseMin: preferences.hydrationMlPerExerciseMin,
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
