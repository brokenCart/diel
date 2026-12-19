import { z } from "zod";

export const EXERCISE_CATEGORIES = [
  "cardio",
  "strength",
  "flexibility",
  "sports",
  "other",
] as const;

export const INTENSITY_LEVELS = ["low", "medium", "high"] as const;

export const workoutSetInputSchema = z.object({
  exerciseName: z.string().trim().min(1).max(100),
  setNumber: z.number().int().min(1).max(100),
  reps: z.number().int().min(0).max(1000),
  weightKg: z.number().min(0).max(2000).default(0),
  rpe: z.number().min(1).max(10).optional().nullable(),
  isWarmup: z.boolean().default(false),
  restSeconds: z.number().int().min(0).max(3600).optional().nullable(),
});

export const createExerciseLogSchema = z
  .object({
    id: z.string().uuid().optional(),
    title: z.string().trim().min(1).max(120),
    category: z.enum(EXERCISE_CATEGORIES).default("cardio"),
    activityType: z.string().trim().min(1).max(60).default("running"),
    durationMinutes: z.number().int().min(1).max(1440),
    intensity: z.enum(INTENSITY_LEVELS).default("medium"),
    caloriesBurned: z.number().int().min(0).max(20000).optional().nullable(),
    distanceMeters: z.number().min(0).max(1000000).optional().nullable(),
    startedAt: z.string().datetime().optional(),
    endedAt: z.string().datetime().optional().nullable(),
    templateId: z.string().uuid().optional().nullable(),
    notes: z.string().max(1000).optional().nullable(),
    sets: z.array(workoutSetInputSchema).max(200).optional(),
  })
  .refine(
    (data) =>
      !data.startedAt ||
      !data.endedAt ||
      new Date(data.endedAt) >= new Date(data.startedAt),
    {
      message: "End time must be after start time",
      path: ["endedAt"],
    }
  );

export const updateExerciseLogSchema = createExerciseLogSchema
  .innerType()
  .partial()
  .omit({ id: true })
  .refine(
    (data) =>
      !data.startedAt ||
      !data.endedAt ||
      new Date(data.endedAt) >= new Date(data.startedAt),
    {
      message: "End time must be after start time",
      path: ["endedAt"],
    }
  );

export const createExerciseLibrarySchema = z.object({
  name: z.string().trim().min(1).max(100),
  category: z.enum(EXERCISE_CATEGORIES).default("strength"),
  muscleGroup: z.string().trim().max(40).optional().nullable(),
  equipment: z.string().trim().max(40).optional().nullable(),
});

export const workoutTemplateExerciseInputSchema = z.object({
  exerciseName: z.string().trim().min(1).max(100),
  targetSets: z.number().int().min(1).max(30).default(3),
  targetReps: z.number().int().min(1).max(500).default(10),
  targetWeightKg: z.number().min(0).max(2000).optional().nullable(),
  restSeconds: z.number().int().min(0).max(3600).optional().nullable().default(90),
  sortOrder: z.number().int().min(0).max(200).optional(),
});

export const createWorkoutTemplateSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).optional().nullable(),
  category: z.enum(EXERCISE_CATEGORIES).default("strength"),
  exercises: z.array(workoutTemplateExerciseInputSchema).min(1).max(50),
});

export const updateWorkoutTemplateSchema = createWorkoutTemplateSchema
  .partial()
  .omit({ id: true });
