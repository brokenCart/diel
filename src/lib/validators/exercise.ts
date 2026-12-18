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

export const createExerciseLogSchema = z.object({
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
  notes: z.string().max(1000).optional().nullable(),
  sets: z.array(workoutSetInputSchema).max(200).optional(),
});

export const updateExerciseLogSchema = createExerciseLogSchema.partial().omit({ id: true });
