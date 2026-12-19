import { z } from "zod";
import { isValidTimezone } from "@/lib/health/reminders";

export const updatePreferencesSchema = z.object({
  unitSystem: z.enum(["metric", "imperial"]).optional(),
  timezone: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .refine(isValidTimezone, "Invalid timezone")
    .optional(),
  waterGoalMl: z.number().int().min(200).max(15000).optional(),
  calorieGoalKcal: z.number().int().min(500).max(15000).optional(),
  proteinGoalG: z.number().int().min(10).max(1000).optional(),
  carbsGoalG: z.number().int().min(10).max(1500).optional(),
  fatGoalG: z.number().int().min(10).max(500).optional(),
  exerciseGoalMinutes: z.number().int().min(5).max(600).optional(),
  sleepGoalMinutes: z.number().int().min(60).max(960).optional(),
  dynamicHydrationEnabled: z.boolean().optional(),
  hydrationMlPerExerciseMin: z.number().int().min(0).max(100).optional(),
});
