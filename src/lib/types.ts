import type {
  AnalyticsDayInput,
  AnalyticsRange,
  CorrelationBucket,
  CorrelationInsight,
  CorrelationMetricKind,
  CorrelationPoint,
  CorrelationStats,
  DomainTrendStats,
} from "@/lib/health/analytics";
import type {
  NutritionItemDto,
  NutritionSearchSource,
  NutritionSource,
} from "@/lib/health/nutrition";
import type { PersonalRecordSummary } from "@/lib/health/workouts";
import type { ReminderSlot } from "@/lib/health/reminders";
import type { UnitSystem } from "@/lib/health/units";
import type { AiInsightType, AiProvider } from "@/lib/validators/ai";
import type { ImportSource } from "@/lib/validators/import";

export type {
  AiInsightType,
  AiProvider,
  AnalyticsRange,
  CorrelationBucket,
  CorrelationInsight,
  CorrelationMetricKind,
  CorrelationPoint,
  CorrelationStats,
  DomainTrendStats,
  NutritionItemDto,
  NutritionSearchSource,
  NutritionSource,
};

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
  fdcId: string | null;
  barcode: string | null;
  aiEstimated?: boolean;
  photoUrl?: string | null;
  source?: string;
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

export interface NutritionSearchResponseDto {
  query: string | null;
  barcode: string | null;
  source: NutritionSearchSource;
  cached: boolean;
  partialError?: string;
  items: NutritionItemDto[];
}

export interface WorkoutSetDto {
  id: string;
  exerciseName: string;
  setNumber: number;
  reps: number;
  weightKg: number;
  rpe: number | null;
  isWarmup: boolean;
  isPr: boolean;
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
  templateId: string | null;
  notes: string | null;
  sets: WorkoutSetDto[];
}

export interface ExerciseLibraryItemDto {
  id: string;
  userId: string | null;
  name: string;
  category: string;
  muscleGroup: string | null;
  equipment: string | null;
  isCustom: boolean;
}

export interface WorkoutTemplateExerciseDto {
  id: string;
  templateId: string;
  exerciseName: string;
  targetSets: number;
  targetReps: number;
  targetWeightKg: number | null;
  restSeconds: number | null;
  sortOrder: number;
}

export interface WorkoutTemplateDto {
  id: string;
  name: string;
  description: string | null;
  category: string;
  exercises: WorkoutTemplateExerciseDto[];
}

export type PersonalRecordDto = PersonalRecordSummary;

export interface SleepLogDto {
  id: string;
  bedtime: string;
  wakeTime: string;
  sleepDate: string;
  durationMinutes: number;
  isNap: boolean;
  qualityRating: number | null;
  latencyMinutes: number | null;
  wakeUpsCount: number | null;
  deepMinutes: number | null;
  remMinutes: number | null;
  lightMinutes: number | null;
  awakeMinutes: number | null;
  tags: string[];
  notes: string | null;
}

export interface ReminderDto {
  slot: ReminderSlot;
  enabled: boolean;
  /** Local `HH:MM`. Null for repeating reminders. */
  timeOfDay: string | null;
  intervalMinutes: number | null;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
}

export interface RemindersResponseDto {
  /** Null when the server has no Web Push keys. */
  publicKey: string | null;
  reminders: ReminderDto[];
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

export type AnalyticsDayDto = AnalyticsDayInput;

export interface AnalyticsResponseDto {
  range: AnalyticsRange;
  startDate: string;
  endDate: string;
  preferences: UserPreferencesDto;
  days: AnalyticsDayDto[];
  summary: {
    water: DomainTrendStats;
    food: DomainTrendStats & {
      avgProteinG: number;
      avgCarbsG: number;
      avgFatG: number;
      avgFiberG: number;
    };
    exercise: DomainTrendStats & {
      totalWorkouts: number;
      totalVolumeKg: number;
      totalCaloriesBurned: number;
      totalPrs: number;
    };
    sleep: DomainTrendStats & {
      avgQuality: number | null;
      totalNapMinutes: number;
    };
  };
  correlations: CorrelationInsight[];
}

export interface ImportJobDto {
  id: string;
  source: ImportSource;
  /** `interrupted`: the page closed before the import finished. */
  status: "processing" | "completed" | "failed" | "interrupted";
  totalRecords: number;
  importedRecords: number;
  skippedRecords: number;
  errorMessage: string | null;
  createdAt: string;
}

export interface AiSettingsDto {
  aiProvider: AiProvider;
  hasAiApiKey: boolean;
  storageConfigured: boolean;
  canStoreByokKey: boolean;
}

export interface AiMealEstimateItemDto {
  name: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  servingSize: number | null;
  servingUnit: string | null;
  servings: number;
  confidence: "high" | "medium" | "low";
  notes: string | null;
}

export interface AiMealEstimateResponseDto {
  provider: AiProvider;
  mealType: string | null;
  items: AiMealEstimateItemDto[];
  photoUrl: string | null;
  photoSaveFailed?: boolean;
}

export interface AiInsightDto {
  id: string;
  insightType: AiInsightType;
  periodStart: string;
  periodEnd: string;
  title: string;
  summary: string;
  highlights: string[];
  provider: AiProvider;
  createdAt: string;
}

export interface AiInsightsResponseDto {
  insights: AiInsightDto[];
  aiProvider: AiProvider;
  configured: boolean;
}
