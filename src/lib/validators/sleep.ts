import { z } from "zod";

export const createSleepLogSchema = z
  .object({
    id: z.string().uuid().optional(),
    bedtime: z.string().datetime(),
    wakeTime: z.string().datetime(),
    isNap: z.boolean().default(false),
    qualityRating: z.number().int().min(1).max(5).nullable().default(null),
    latencyMinutes: z.number().int().min(0).max(600).optional().nullable(),
    wakeUpsCount: z.number().int().min(0).max(100).optional().nullable(),
    deepMinutes: z.number().int().min(0).max(1440).optional().nullable(),
    remMinutes: z.number().int().min(0).max(1440).optional().nullable(),
    lightMinutes: z.number().int().min(0).max(1440).optional().nullable(),
    awakeMinutes: z.number().int().min(0).max(1440).optional().nullable(),
    tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
    notes: z.string().max(1000).optional().nullable(),
    timezone: z.string().max(80).optional(),
  })
  .refine((data) => new Date(data.wakeTime) > new Date(data.bedtime), {
    message: "Wake time must be after bedtime",
    path: ["wakeTime"],
  });

export const updateSleepLogSchema = z
  .object({
    bedtime: z.string().datetime().optional(),
    wakeTime: z.string().datetime().optional(),
    isNap: z.boolean().optional(),
    qualityRating: z.number().int().min(1).max(5).nullable().optional(),
    latencyMinutes: z.number().int().min(0).max(600).optional().nullable(),
    wakeUpsCount: z.number().int().min(0).max(100).optional().nullable(),
    deepMinutes: z.number().int().min(0).max(1440).optional().nullable(),
    remMinutes: z.number().int().min(0).max(1440).optional().nullable(),
    lightMinutes: z.number().int().min(0).max(1440).optional().nullable(),
    awakeMinutes: z.number().int().min(0).max(1440).optional().nullable(),
    tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
    notes: z.string().max(1000).optional().nullable(),
    timezone: z.string().max(80).optional(),
  })
  .refine(
    (data) => {
      if (data.bedtime && data.wakeTime) {
        return new Date(data.wakeTime) > new Date(data.bedtime);
      }
      return true;
    },
    {
      message: "Wake time must be after bedtime",
      path: ["wakeTime"],
    }
  );
