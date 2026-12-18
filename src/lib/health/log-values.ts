import { computeEffectiveMl } from "@/lib/health/hydration";
import {
  computeSleepDurationMinutes,
  getSleepAttributionDate,
} from "@/lib/health/sleep";
import { detectPersonalRecords, type WorkoutSetShape } from "@/lib/health/workouts";
import type { LogInput } from "@/lib/validators/sync";

/*
 * Turns validated input into stored columns. The sync endpoint and the offline
 * copy both use these, so an entry looks the same before and after it syncs.
 */

export function waterValues(data: LogInput<"water">, editedAt: Date) {
  return {
    amountMl: data.amountMl,
    beverageType: data.beverageType,
    ...computeEffectiveMl(data.amountMl, data.beverageType),
    loggedAt: data.loggedAt ? new Date(data.loggedAt) : editedAt,
    notes: data.notes ?? null,
  };
}

export function foodValues(data: LogInput<"food">, editedAt: Date) {
  return {
    mealType: data.mealType,
    name: data.name,
    description: data.description ?? null,
    calories: data.calories,
    proteinG: data.proteinG,
    carbsG: data.carbsG,
    fatG: data.fatG,
    fiberG: data.fiberG,
    servingSize: data.servingSize ?? null,
    servingUnit: data.servingUnit ?? null,
    servings: data.servings,
    loggedAt: data.loggedAt ? new Date(data.loggedAt) : editedAt,
    fdcId: data.fdcId ?? null,
    barcode: data.barcode ?? null,
    aiEstimated: data.aiEstimated ?? false,
    photoUrl: data.photoUrl ?? null,
    // Left out otherwise, so editing an imported meal keeps the source it came from.
    ...(data.source === "ai" || data.aiEstimated ? { source: "ai" } : {}),
    notes: data.notes ?? null,
  };
}

export function exerciseValues(data: LogInput<"exercise">, editedAt: Date) {
  const startedAt = data.startedAt ? new Date(data.startedAt) : editedAt;
  return {
    title: data.title,
    category: data.category,
    activityType: data.activityType,
    durationMinutes: data.durationMinutes,
    intensity: data.intensity,
    caloriesBurned: data.caloriesBurned ?? null,
    distanceMeters: data.distanceMeters ?? null,
    startedAt,
    endedAt: data.endedAt
      ? new Date(data.endedAt)
      : new Date(startedAt.getTime() + data.durationMinutes * 60000),
    templateId: data.templateId ?? null,
    notes: data.notes ?? null,
  };
}

export function sleepValues(data: LogInput<"sleep">, timezone: string) {
  const bedtime = new Date(data.bedtime);
  const wakeTime = new Date(data.wakeTime);
  return {
    bedtime,
    wakeTime,
    sleepDate: getSleepAttributionDate(wakeTime, data.timezone ?? timezone),
    durationMinutes: computeSleepDurationMinutes(bedtime, wakeTime),
    isNap: data.isNap,
    qualityRating: data.qualityRating,
    latencyMinutes: data.latencyMinutes ?? null,
    wakeUpsCount: data.wakeUpsCount ?? null,
    deepMinutes: data.deepMinutes ?? null,
    remMinutes: data.remMinutes ?? null,
    lightMinutes: data.lightMinutes ?? null,
    awakeMinutes: data.awakeMinutes ?? null,
    tags: data.tags,
    notes: data.notes ?? null,
  };
}

export function setValues(
  sets: NonNullable<LogInput<"exercise">["sets"]>,
  history: WorkoutSetShape[]
) {
  const { flags } = detectPersonalRecords(sets, history);
  return sets.map((set, index) => ({
    exerciseName: set.exerciseName,
    setNumber: set.setNumber,
    reps: set.reps,
    weightKg: set.weightKg,
    rpe: set.rpe ?? null,
    isWarmup: set.isWarmup,
    isPr: flags[index],
    restSeconds: set.restSeconds ?? null,
  }));
}
