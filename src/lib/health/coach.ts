import type { AnalyticsResponseDto } from "@/lib/types";
import type { AnalyticsDayInput, CorrelationMetricKind } from "./analytics";
import { displayVolumeValue, displayWeightValue, volumeUnit, weightUnit } from "./units";

export interface CoachPeriodSummary {
  loggedDays: {
    water: number;
    food: number;
    exercise: number;
    sleep: number;
  };
  averages: {
    waterMl: number;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    exerciseMinutes: number;
    sleepMinutes: number;
    sleepQuality: number | null;
  };
  goalMetDays: {
    water: number;
    exercise: number;
    sleep: number;
  };
  totalWorkouts: number;
  totalVolumeKg: number;
  totalPrs: number;
}

export interface CoachSnapshot {
  periodStart: string;
  periodEnd: string;
  /** Set when the period includes today, whose totals are not final. */
  inProgressDate: string | null;
  loggedDaysCount: number;
  unitSystem: "metric" | "imperial";
  goals: {
    waterGoalMl: number;
    calorieGoalKcal: number;
    proteinGoalG: number;
    carbsGoalG: number;
    fatGoalG: number;
    exerciseGoalMinutes: number;
    sleepGoalMinutes: number;
  };
  current7d: CoachPeriodSummary;
  previous7d: CoachPeriodSummary;
  anomalies: string[];
  correlations: {
    id: string;
    title: string;
    yMetric: CorrelationMetricKind;
    r: number | null;
    strength: string;
    direction: string;
    sampleSize: number;
    buckets: { label: string; averageY: number | null; count: number }[];
  }[];
}

function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
}

function meanOfPositive(values: number[]): number {
  const positive = values.filter((v) => v > 0);
  if (positive.length === 0) return 0;
  return roundOne(positive.reduce((sum, v) => sum + v, 0) / positive.length);
}

function summarizeDays(
  days: AnalyticsDayInput[],
  goals: CoachSnapshot["goals"]
): CoachPeriodSummary {
  const waterLogged = days.filter((d) => d.waterMl > 0);
  const foodLogged = days.filter(
    (d) => d.calories > 0 || d.proteinG > 0 || d.carbsG > 0 || d.fatG > 0
  );
  const exerciseLogged = days.filter((d) => d.exerciseMinutes > 0);
  const sleepLogged = days.filter((d) => d.sleepMinutes > 0);
  const qualityDays = days.filter((d) => d.sleepQuality !== null);

  return {
    loggedDays: {
      water: waterLogged.length,
      food: foodLogged.length,
      exercise: exerciseLogged.length,
      sleep: sleepLogged.length,
    },
    averages: {
      waterMl: meanOfPositive(days.map((d) => d.waterMl)),
      calories: meanOfPositive(days.map((d) => d.calories)),
      proteinG: meanOfPositive(days.map((d) => d.proteinG)),
      carbsG: meanOfPositive(days.map((d) => d.carbsG)),
      fatG: meanOfPositive(days.map((d) => d.fatG)),
      exerciseMinutes: meanOfPositive(days.map((d) => d.exerciseMinutes)),
      sleepMinutes: meanOfPositive(days.map((d) => d.sleepMinutes)),
      sleepQuality:
        qualityDays.length > 0
          ? roundOne(
              qualityDays.reduce((sum, d) => sum + (d.sleepQuality ?? 0), 0) /
                qualityDays.length
            )
          : null,
    },
    goalMetDays: {
      water: days.filter((d) => d.waterMl > 0 && d.waterMl >= d.waterGoalMl).length,
      exercise: days.filter(
        (d) => d.exerciseMinutes > 0 && d.exerciseMinutes >= goals.exerciseGoalMinutes
      ).length,
      sleep: days.filter(
        (d) => d.sleepMinutes > 0 && d.sleepMinutes >= goals.sleepGoalMinutes
      ).length,
    },
    totalWorkouts: days.reduce((sum, d) => sum + d.workoutCount, 0),
    totalVolumeKg: roundOne(days.reduce((sum, d) => sum + d.workoutVolumeKg, 0)),
    totalPrs: days.reduce((sum, d) => sum + d.prCount, 0),
  };
}

function detectAnomalies(
  current7dDays: AnalyticsDayInput[],
  goals: CoachSnapshot["goals"],
  todayStr: string | null
): string[] {
  const anomalies: string[] = [];
  // Today's intake and exercise are still being logged, so a low total is not an anomaly.
  const finishedDays = current7dDays.filter((d) => d.date !== todayStr);

  const shortSleepDays = current7dDays.filter(
    (d) => d.sleepMinutes > 0 && d.sleepMinutes < goals.sleepGoalMinutes * 0.75
  );
  if (shortSleepDays.length > 0) {
    anomalies.push(
      `${shortSleepDays.length} ${
        shortSleepDays.length === 1 ? "night" : "nights"
      } under 75% of the ${goals.sleepGoalMinutes} min sleep goal (${shortSleepDays
        .map((d) => d.date)
        .join(", ")})`
    );
  }

  const lowWaterDays = finishedDays.filter(
    (d) => d.waterMl > 0 && d.waterMl < d.waterGoalMl * 0.6
  );
  if (lowWaterDays.length > 0) {
    anomalies.push(
      `${lowWaterDays.length} logged ${
        lowWaterDays.length === 1 ? "day" : "days"
      } under 60% of the daily water goal (${lowWaterDays.map((d) => d.date).join(", ")})`
    );
  }

  let maxGap = 0;
  let gap = 0;
  for (const day of finishedDays) {
    if (day.exerciseMinutes === 0) {
      gap += 1;
      maxGap = Math.max(maxGap, gap);
    } else {
      gap = 0;
    }
  }
  if (maxGap >= 3 && maxGap < finishedDays.length) {
    anomalies.push(`${maxGap} consecutive days without logged exercise`);
  }

  const loggedCalories = finishedDays
    .filter((d) => d.calories > 0)
    .map((d) => d.calories);
  if (loggedCalories.length >= 2) {
    const min = Math.min(...loggedCalories);
    const max = Math.max(...loggedCalories);
    if (max - min >= Math.max(700, goals.calorieGoalKcal * 0.4)) {
      anomalies.push(
        `Calorie intake swung from ${min} to ${max} kcal across logged days`
      );
    }
  }

  const lowProteinDays = finishedDays.filter(
    (d) => d.calories > 0 && d.proteinG < goals.proteinGoalG * 0.65
  );
  if (lowProteinDays.length >= 2) {
    anomalies.push(
      `${lowProteinDays.length} food-logged days under 65% of the ${goals.proteinGoalG}g protein goal`
    );
  }

  return anomalies;
}

export function sanitizeCoachText(text: string): string {
  return text
    .replace(/\s*[—–]\s*/g, " - ")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildCoachSnapshot(
  analytics: AnalyticsResponseDto,
  todayStr: string | null = null
): CoachSnapshot {
  const trailing14 = analytics.days.slice(-14);
  const current7dDays = trailing14.slice(-7);
  const previous7dDays =
    trailing14.length > 7 ? trailing14.slice(0, trailing14.length - 7) : [];

  const goals: CoachSnapshot["goals"] = {
    waterGoalMl: analytics.preferences.waterGoalMl,
    calorieGoalKcal: analytics.preferences.calorieGoalKcal,
    proteinGoalG: analytics.preferences.proteinGoalG,
    carbsGoalG: analytics.preferences.carbsGoalG,
    fatGoalG: analytics.preferences.fatGoalG,
    exerciseGoalMinutes: analytics.preferences.exerciseGoalMinutes,
    sleepGoalMinutes: analytics.preferences.sleepGoalMinutes,
  };

  const loggedDaysCount = trailing14.filter(
    (d) =>
      d.waterMl > 0 ||
      d.calories > 0 ||
      d.exerciseMinutes > 0 ||
      d.sleepMinutes > 0
  ).length;

  return {
    periodStart: current7dDays[0]?.date ?? analytics.startDate,
    periodEnd: current7dDays.at(-1)?.date ?? analytics.endDate,
    inProgressDate: current7dDays.some((d) => d.date === todayStr) ? todayStr : null,
    loggedDaysCount,
    unitSystem: analytics.preferences.unitSystem,
    goals,
    current7d: summarizeDays(current7dDays, goals),
    previous7d: summarizeDays(previous7dDays, goals),
    anomalies: detectAnomalies(current7dDays, goals, todayStr),
    correlations: analytics.correlations.map((c) => ({
      id: c.id,
      title: c.title,
      yMetric: c.yMetric,
      r: c.stats.r,
      strength: c.stats.strength,
      direction: c.stats.direction,
      sampleSize: c.stats.sampleSize,
      buckets: c.buckets,
    })),
  };
}

export function buildMealEstimationSystemPrompt(): string {
  return [
    "You estimate nutrition facts from meal descriptions and meal photos for a daily health tracker.",
    "Break the meal into clear, separate items when multiple foods are present.",
    "Return realistic calories, proteinG, carbsG, fatG, fiberG, servingSize, servingUnit, servings, confidence, and optional short notes.",
    "All macro fields are in grams for the stated serving multiplied by servings.",
    "Set mealType to breakfast, lunch, dinner, or snack when obvious, otherwise null.",
    "If an image is provided, judge visible portion sizes conservatively and set confidence to medium or low when ambiguous.",
    "Write plain, direct, factual text. Never use em dashes, en dashes, emojis, marketing hype, or filler words (elevate, unlock, empower, holistic, journey, seamless, supercharge, curated, thrive).",
  ].join(" ");
}

/** Converts stored metric values to the user's units, so the model never does unit math. */
function toDisplaySnapshot(snapshot: CoachSnapshot) {
  const { unitSystem, goals, current7d, previous7d, correlations, ...rest } = snapshot;
  const { waterGoalMl, ...otherGoals } = goals;
  const convertY = (value: number | null, yMetric: CorrelationMetricKind) => {
    if (value === null) return null;
    if (yMetric === "volume_ml") return displayVolumeValue(value, unitSystem);
    if (yMetric === "volume_kg") return displayWeightValue(value, unitSystem);
    return value;
  };
  const metricUnit = (yMetric: CorrelationMetricKind) => {
    if (yMetric === "volume_ml") return volumeUnit(unitSystem);
    if (yMetric === "volume_kg") return weightUnit(unitSystem);
    if (yMetric === "sleep_hours") return "hours";
    if (yMetric === "sleep_quality") return "stars";
    return "minutes";
  };
  const period = ({ averages, totalVolumeKg, ...summary }: CoachPeriodSummary) => {
    const { waterMl, ...otherAverages } = averages;
    return {
      ...summary,
      averagesPerLoggedDay: {
        water: displayVolumeValue(waterMl, unitSystem),
        ...otherAverages,
      },
      totalLiftedWeight: displayWeightValue(totalVolumeKg, unitSystem),
    };
  };
  return {
    ...rest,
    units: {
      water: volumeUnit(unitSystem),
      weight: weightUnit(unitSystem),
      energy: "kcal",
      macros: "g",
      duration: "minutes",
    },
    goals: { water: displayVolumeValue(waterGoalMl, unitSystem), ...otherGoals },
    current7d: period(current7d),
    previous7d: period(previous7d),
    correlations: correlations.map(({ yMetric, buckets, ...c }) => ({
      ...c,
      unit: metricUnit(yMetric),
      buckets: buckets.map((b) => ({
        ...b,
        averageY: convertY(b.averageY, yMetric),
      })),
    })),
  };
}

export function buildHealthCoachPrompts(snapshot: CoachSnapshot): {
  system: string;
  user: string;
} {
  const system = [
    "You analyze 7-day and prior 7-day health tracking data (water, food, exercise, sleep) and return up to 3 concise, concrete insights.",
    "Return 1 weekly_summary, and up to 2 additional insights using anomaly (when notable drops, gaps, or swings exist) or habit (practical next-week adjustment tied to the data).",
    "Use only facts and numbers present in the JSON snapshot. Never invent metrics, diagnoses, or medical advice.",
    "Keep each title short (3 to 8 words), summary 1 to 2 plain sentences, and highlights 2 to 4 crisp bullet strings with numbers.",
    "Never use em dashes, en dashes, emojis, exclamation marks, or cliché filler words (elevate, unlock, empower, holistic, journey, seamless, supercharge, curated, delve, thrive).",
  ].join(" ");

  const user = [
    `Analyze this snapshot for ${snapshot.periodStart} to ${snapshot.periodEnd}.`,
    "Values already use the units listed in the snapshot. Keep those units and do not convert them. Write durations of 60 minutes or more as hours and minutes.",
    ...(snapshot.inProgressDate
      ? [
          `${snapshot.inProgressDate} is still in progress. Do not describe its low totals as a drop or a missed goal.`,
        ]
      : []),
    JSON.stringify(toDisplaySnapshot(snapshot)),
  ].join("\n\n");

  return { system, user };
}
