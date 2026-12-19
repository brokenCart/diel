import { z } from "zod";

export const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"] as const;
export type MealType = (typeof MEAL_TYPES)[number];

export const NUTRITION_SEARCH_SOURCES = ["all", "openfoodfacts", "usda"] as const;

export const createFoodLogSchema = z.object({
  id: z.string().uuid().optional(),
  mealType: z.enum(MEAL_TYPES).default("snack"),
  name: z.string().trim().min(1).max(120),
  description: z.string().max(500).optional().nullable(),
  calories: z.number().int().min(0).max(20000).default(0),
  proteinG: z.number().min(0).max(2000).default(0),
  carbsG: z.number().min(0).max(2000).default(0),
  fatG: z.number().min(0).max(2000).default(0),
  fiberG: z.number().min(0).max(500).default(0),
  servingSize: z.number().positive().max(10000).optional().nullable(),
  servingUnit: z.string().max(30).optional().nullable(),
  servings: z.number().positive().max(100).default(1),
  loggedAt: z.string().datetime().optional(),
  fdcId: z.string().trim().max(40).optional().nullable(),
  barcode: z.string().trim().max(40).optional().nullable(),
  aiEstimated: z.boolean().optional(),
  photoUrl: z.string().url().regex(/^https?:\/\//i).max(2048).optional().nullable(),
  source: z.enum(["manual", "ai"]).optional(),
  notes: z.string().max(500).optional().nullable(),
  saveAsFavorite: z.boolean().optional(),
});

export const updateFoodLogSchema = createFoodLogSchema
  .partial()
  .omit({ id: true, saveAsFavorite: true, source: true });

export const nutritionSearchQuerySchema = z
  .object({
    q: z.string().trim().min(2).max(120).optional(),
    barcode: z
      .string()
      .trim()
      .regex(/^\d{6,14}$/, "Barcode must be 6 to 14 digits")
      .optional(),
    source: z.enum(NUTRITION_SEARCH_SOURCES).default("all"),
  })
  .refine((data) => Boolean(data.q || data.barcode), {
    message: "Provide a search query or barcode",
  });

export const createFavoriteMealSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(120),
  mealType: z.enum(MEAL_TYPES).default("snack"),
  calories: z.number().int().min(0).max(20000).default(0),
  proteinG: z.number().min(0).max(2000).default(0),
  carbsG: z.number().min(0).max(2000).default(0),
  fatG: z.number().min(0).max(2000).default(0),
  fiberG: z.number().min(0).max(500).default(0),
  servingSize: z.number().positive().max(10000).optional().nullable(),
  servingUnit: z.string().max(30).optional().nullable(),
});
