export const APP_CONFIG = {
  name: "Diel",
  tagline: "Your 24-hour daily cycle across water, food, exercise, and sleep",
  domains: {
    water: {
      label: "Water",
      accent: "sky",
      colorHex: "#0ea5e9",
    },
    food: {
      label: "Food",
      accent: "emerald",
      colorHex: "#10b981",
    },
    exercise: {
      label: "Exercise",
      accent: "orange",
      colorHex: "#f97316",
    },
    sleep: {
      label: "Sleep",
      accent: "indigo",
      colorHex: "#6366f1",
    },
  },
  defaultGoals: {
    unitSystem: "metric" as const,
    timezone: "UTC",
    waterGoalMl: 2500,
    calorieGoalKcal: 2000,
    proteinGoalG: 150,
    carbsGoalG: 200,
    fatGoalG: 65,
    exerciseGoalMinutes: 30,
    sleepGoalMinutes: 480,
    dynamicHydrationEnabled: true,
    hydrationMlPerExerciseMin: 12,
  },
} as const;

export const DEFAULT_WATER_PRESETS = [
  { label: "Glass", amountMl: 250, beverageType: "water", sortOrder: 0 },
  { label: "Bottle", amountMl: 500, beverageType: "water", sortOrder: 1 },
  { label: "Coffee", amountMl: 240, beverageType: "coffee", sortOrder: 2 },
  { label: "Green Tea", amountMl: 240, beverageType: "tea", sortOrder: 3 },
] as const;
