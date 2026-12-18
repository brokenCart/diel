export const BEVERAGE_TYPES = [
  "water",
  "electrolytes",
  "milk",
  "tea",
  "juice",
  "coffee",
  "other",
] as const;

export type BeverageType = (typeof BEVERAGE_TYPES)[number];

export const BEVERAGE_FACTORS: Record<BeverageType, number> = {
  water: 1.0,
  electrolytes: 1.15,
  milk: 1.0,
  tea: 0.9,
  juice: 0.9,
  coffee: 0.8,
  other: 0.85,
};

export const BEVERAGE_LABELS: Record<BeverageType, string> = {
  water: "Water",
  electrolytes: "Electrolytes",
  milk: "Milk",
  tea: "Tea",
  juice: "Juice",
  coffee: "Coffee",
  other: "Other",
};

export function getHydrationFactor(beverageType: string): number {
  if (beverageType in BEVERAGE_FACTORS) {
    return BEVERAGE_FACTORS[beverageType as BeverageType];
  }
  return BEVERAGE_FACTORS.other;
}

export function computeEffectiveMl(amountMl: number, beverageType: string): {
  hydrationFactor: number;
  effectiveMl: number;
} {
  const safeAmount = Math.max(0, Math.round(amountMl));
  const hydrationFactor = getHydrationFactor(beverageType);
  return {
    hydrationFactor,
    effectiveMl: Math.round(safeAmount * hydrationFactor),
  };
}

export function computeDynamicWaterGoal(
  baseGoalMl: number,
  exerciseMinutes: number,
  enabled: boolean,
  mlPerExerciseMin: number
): {
  baseGoalMl: number;
  exerciseBonusMl: number;
  effectiveGoalMl: number;
} {
  const safeBase = Math.max(0, Math.round(baseGoalMl));
  const safeExercise = Math.max(0, Math.round(exerciseMinutes));
  const safeRate = Math.max(0, Math.round(mlPerExerciseMin));
  const exerciseBonusMl = enabled ? safeExercise * safeRate : 0;
  return {
    baseGoalMl: safeBase,
    exerciseBonusMl,
    effectiveGoalMl: safeBase + exerciseBonusMl,
  };
}
