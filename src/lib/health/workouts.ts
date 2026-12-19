export interface WorkoutSetShape {
  exerciseName: string;
  reps: number;
  weightKg: number;
  isWarmup?: boolean;
}

export interface HistoricalWorkoutSetShape extends WorkoutSetShape {
  achievedAt?: string;
}

export interface PersonalRecordSummary {
  exerciseName: string;
  bestWeightKg: number;
  bestReps: number;
  estimated1RmKg: number;
  achievedAt: string;
  totalSets: number;
}

export function normalizeExerciseName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Epley estimated 1-rep max in kg, rounded to 2 decimal places. */
export function computeEstimated1Rm(weightKg: number, reps: number): number {
  if (!Number.isFinite(weightKg) || !Number.isFinite(reps) || weightKg <= 0 || reps <= 0) {
    return 0;
  }
  if (reps === 1) {
    return Math.round(weightKg * 100) / 100;
  }
  return Math.round(weightKg * (1 + reps / 30) * 100) / 100;
}

/** Total working-set volume in kg (excludes warmups), rounded to 1 decimal place. */
export function computeWorkoutVolumeKg(
  sets: { reps: number; weightKg: number; isWarmup?: boolean }[]
): number {
  let total = 0;
  for (const set of sets) {
    if (set.isWarmup) continue;
    const reps = Math.max(0, set.reps);
    const weight = Math.max(0, set.weightKg);
    total += reps * weight;
  }
  return Math.round(total * 10) / 10;
}

interface BaselineRecord {
  maxE1Rm: number;
  maxWeightKg: number;
  maxBodyweightReps: number;
}

export function detectPersonalRecords(
  incomingSets: WorkoutSetShape[],
  historicalSets: WorkoutSetShape[]
): { flags: boolean[]; prCount: number } {
  const baselines = new Map<string, BaselineRecord>();

  for (const set of historicalSets) {
    if (set.isWarmup || set.reps <= 0) continue;
    const key = normalizeExerciseName(set.exerciseName);
    if (!key) continue;
    const current = baselines.get(key) ?? {
      maxE1Rm: 0,
      maxWeightKg: 0,
      maxBodyweightReps: 0,
    };
    if (set.weightKg > 0) {
      const e1Rm = computeEstimated1Rm(set.weightKg, set.reps);
      current.maxE1Rm = Math.max(current.maxE1Rm, e1Rm);
      current.maxWeightKg = Math.max(current.maxWeightKg, set.weightKg);
    } else {
      current.maxBodyweightReps = Math.max(current.maxBodyweightReps, set.reps);
    }
    baselines.set(key, current);
  }

  let prCount = 0;
  const flags = incomingSets.map((set) => {
    if (set.isWarmup || set.reps <= 0) return false;
    const key = normalizeExerciseName(set.exerciseName);
    if (!key) return false;

    const baseline = baselines.get(key);
    if (!baseline) {
      // First session for an exercise establishes the baseline rather than flagging PRs.
      return false;
    }

    if (set.weightKg > 0) {
      const e1Rm = computeEstimated1Rm(set.weightKg, set.reps);
      const isPr = e1Rm > baseline.maxE1Rm || set.weightKg > baseline.maxWeightKg;
      if (isPr) {
        baseline.maxE1Rm = Math.max(baseline.maxE1Rm, e1Rm);
        baseline.maxWeightKg = Math.max(baseline.maxWeightKg, set.weightKg);
        prCount += 1;
        return true;
      }
      return false;
    }

    if (baseline.maxWeightKg === 0 && set.reps > baseline.maxBodyweightReps) {
      baseline.maxBodyweightReps = set.reps;
      prCount += 1;
      return true;
    }

    return false;
  });

  return { flags, prCount };
}

export function summarizePersonalRecords(
  sets: {
    exerciseName: string;
    reps: number;
    weightKg: number;
    isWarmup: boolean;
    achievedAt: string;
  }[]
): PersonalRecordSummary[] {
  const byExercise = new Map<
    string,
    {
      exerciseName: string;
      bestWeightKg: number;
      bestReps: number;
      estimated1RmKg: number;
      achievedAt: string;
      latestSetAt: string;
      totalSets: number;
    }
  >();

  for (const set of sets) {
    if (set.isWarmup || set.reps <= 0) continue;
    const key = normalizeExerciseName(set.exerciseName);
    if (!key) continue;

    const e1Rm = computeEstimated1Rm(set.weightKg, set.reps);
    const roundedWeight = Math.round(set.weightKg * 100) / 100;
    const existing = byExercise.get(key);

    if (!existing) {
      byExercise.set(key, {
        exerciseName: set.exerciseName.trim(),
        bestWeightKg: roundedWeight,
        bestReps: set.reps,
        estimated1RmKg: e1Rm,
        achievedAt: set.achievedAt,
        latestSetAt: set.achievedAt,
        totalSets: 1,
      });
      continue;
    }

    existing.totalSets += 1;
    if (Date.parse(set.achievedAt) >= Date.parse(existing.latestSetAt)) {
      existing.latestSetAt = set.achievedAt;
      existing.exerciseName = set.exerciseName.trim();
    }

    const beatsWeight = roundedWeight > existing.bestWeightKg;
    const beatsWeighted =
      e1Rm > existing.estimated1RmKg ||
      (e1Rm === existing.estimated1RmKg && beatsWeight);
    const beatsBodyweight =
      existing.bestWeightKg === 0 &&
      roundedWeight === 0 &&
      set.reps > existing.bestReps;

    if (beatsWeight || beatsWeighted || beatsBodyweight) {
      if (beatsWeight || beatsWeighted) {
        existing.bestWeightKg = Math.max(existing.bestWeightKg, roundedWeight);
      }
      if (beatsWeighted || beatsBodyweight) {
        existing.bestReps = set.reps;
        existing.estimated1RmKg = e1Rm;
      }
      existing.achievedAt = set.achievedAt;
    }
  }

  return [...byExercise.values()]
    .map((entry) => ({
      exerciseName: entry.exerciseName,
      bestWeightKg: entry.bestWeightKg,
      bestReps: entry.bestReps,
      estimated1RmKg: entry.estimated1RmKg,
      achievedAt: entry.achievedAt,
      totalSets: entry.totalSets,
    }))
    .sort((a, b) => {
      const dateDiff = Date.parse(b.achievedAt) - Date.parse(a.achievedAt);
      if (dateDiff !== 0) return dateDiff;
      return b.estimated1RmKg - a.estimated1RmKg;
    });
}
