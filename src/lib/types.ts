import type { UnitSystem } from "@/lib/health/units";

export interface UserPreferencesDto {
  userId: string;
  unitSystem: UnitSystem;
  timezone: string;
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

export interface WaterPresetDto {
  id: string;
  label: string;
  amountMl: number;
  beverageType: string;
  sortOrder: number;
}

export interface WaterLogDto {
  id: string;
  amountMl: number;
  beverageType: string;
  hydrationFactor: number;
  effectiveMl: number;
  loggedAt: string;
  notes: string | null;
}

export interface FoodLogDto {
  id: string;
  mealType: string;
  name: string;
  description: string | null;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  servingSize: number | null;
  servingUnit: string | null;
  servings: number;
  loggedAt: string;
  notes: string | null;
}

export interface FavoriteMealDto {
  id: string;
  name: string;
  mealType: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  servingSize: number | null;
  servingUnit: string | null;
}

export interface WorkoutSetDto {
  id: string;
  exerciseName: string;
  setNumber: number;
  reps: number;
  weightKg: number;
  rpe: number | null;
  isWarmup: boolean;
  restSeconds: number | null;
}

export interface ExerciseLogDto {
  id: string;
  title: string;
  category: string;
  activityType: string;
  durationMinutes: number;
  intensity: string;
  caloriesBurned: number | null;
  distanceMeters: number | null;
  startedAt: string;
  endedAt: string | null;
  notes: string | null;
  sets: WorkoutSetDto[];
}

export interface SleepLogDto {
  id: string;
  bedtime: string;
  wakeTime: string;
  sleepDate: string;
  durationMinutes: number;
  isNap: boolean;
  qualityRating: number;
  latencyMinutes: number | null;
  wakeUpsCount: number | null;
  deepMinutes: number | null;
  remMinutes: number | null;
  lightMinutes: number | null;
  awakeMinutes: number | null;
  tags: string[];
  notes: string | null;
}

export interface WeekDayDto {
  date: string;
  waterMl: number;
  waterGoalMl: number;
  calories: number;
  exerciseMinutes: number;
  sleepMinutes: number;
}

export interface TimelineItemDto {
  id: string;
  domain: "water" | "food" | "exercise" | "sleep";
  title: string;
  subtitle: string;
  timestamp: string;
}

export interface DashboardResponseDto {
  date: string;
  preferences: UserPreferencesDto;
  presets: WaterPresetDto[];
  summary: {
    water: {
      totalMl: number;
      effectiveMl: number;
      baseGoalMl: number;
      exerciseBonusMl: number;
      effectiveGoalMl: number;
      logs: WaterLogDto[];
    };
    food: {
      totalCalories: number;
      calorieGoalKcal: number;
      proteinG: number;
      proteinGoalG: number;
      carbsG: number;
      carbsGoalG: number;
      fatG: number;
      fatGoalG: number;
      fiberG: number;
      logs: FoodLogDto[];
    };
    exercise: {
      totalMinutes: number;
      goalMinutes: number;
      totalCaloriesBurned: number;
      sessionCount: number;
      logs: ExerciseLogDto[];
    };
    sleep: {
      mainSleepMinutes: number;
      napMinutes: number;
      totalMinutes: number;
      goalMinutes: number;
      avgQuality: number | null;
      logs: SleepLogDto[];
    };
  };
  streaks: {
    water: number;
    food: number;
    exercise: number;
    sleep: number;
  };
  week: WeekDayDto[];
  timeline: TimelineItemDto[];
}
