import { z } from "zod";
import { MEAL_TYPES } from "./food";

export const AI_PROVIDERS = ["gemini", "openai", "anthropic"] as const;
export type AiProvider = (typeof AI_PROVIDERS)[number];

export const AI_INSIGHT_TYPES = ["weekly_summary", "anomaly", "habit"] as const;
export type AiInsightType = (typeof AI_INSIGHT_TYPES)[number];

export const updateAiSettingsSchema = z
  .object({
    aiProvider: z.enum(AI_PROVIDERS).optional(),
    apiKey: z.string().trim().min(10).max(512).nullable().optional(),
  })
  .refine(
    (data) => data.aiProvider !== undefined || data.apiKey !== undefined,
    { message: "Provide a provider or API key update" }
  );

export const estimateMealRequestSchema = z
  .object({
    text: z.string().trim().max(600).optional(),
    imageDataUrl: z.string().max(6_000_000).optional(),
    mealType: z.enum(MEAL_TYPES).optional(),
    savePhoto: z.boolean().optional(),
  })
  .refine((data) => Boolean(data.text?.trim() || data.imageDataUrl?.trim()), {
    message: "Enter a meal description or add a photo",
  });

/*
 * Model output schemas carry no length or range limits. Providers differ in which JSON Schema
 * keywords they accept, and one long sentence should not fail a whole response. The services
 * clamp every value before it is returned or stored.
 */
export const aiMealEstimateItemSchema = z.object({
  name: z.string(),
  calories: z.number(),
  proteinG: z.number(),
  carbsG: z.number(),
  fatG: z.number(),
  fiberG: z.number(),
  servingSize: z.number().nullable(),
  servingUnit: z.string().nullable(),
  servings: z.number(),
  confidence: z.enum(["high", "medium", "low"]),
  notes: z.string().nullable(),
});

export const aiMealEstimateOutputSchema = z.object({
  mealType: z.enum(MEAL_TYPES).nullable(),
  items: z.array(aiMealEstimateItemSchema),
});

export const generateInsightsRequestSchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD")
    .optional(),
  tzOffset: z.number().int().min(-840).max(840).optional(),
});

export const aiCoachInsightOutputSchema = z.object({
  insightType: z.enum(AI_INSIGHT_TYPES),
  title: z.string(),
  summary: z.string(),
  highlights: z.array(z.string()),
});

export const aiCoachOutputSchema = z.object({
  insights: z.array(aiCoachInsightOutputSchema),
});
