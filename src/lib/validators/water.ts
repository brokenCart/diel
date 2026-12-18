import { z } from "zod";
import { BEVERAGE_TYPES } from "@/lib/health/hydration";

export const createWaterLogSchema = z.object({
  id: z.string().uuid().optional(),
  amountMl: z.number().int().min(1).max(10000),
  beverageType: z.enum(BEVERAGE_TYPES).default("water"),
  loggedAt: z.string().datetime().optional(),
  notes: z.string().max(500).optional().nullable(),
});

export const updateWaterLogSchema = createWaterLogSchema.partial().omit({ id: true });

export const createWaterPresetSchema = z.object({
  id: z.string().uuid().optional(),
  label: z.string().trim().min(1).max(40),
  amountMl: z.number().int().min(1).max(10000),
  beverageType: z.enum(BEVERAGE_TYPES).default("water"),
  sortOrder: z.number().int().min(0).max(100).optional(),
});
