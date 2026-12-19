import { z } from "zod";
import { isValidTimezone } from "@/lib/health/reminders";

export const MAX_SLEEP_MINUTES = 1440;

function sleepDurationMinutes(bedtime?: string, wakeTime?: string): number | null {
  if (!bedtime || !wakeTime) return null;
  return Math.round((new Date(wakeTime).getTime() - new Date(bedtime).getTime()) / 60000);
}

function sleepStageTotal(data: {
  deepMinutes?: number | null;
  remMinutes?: number | null;
  lightMinutes?: number | null;
  awakeMinutes?: number | null;
}): number {
  return (
    (data.deepMinutes ?? 0) +
    (data.remMinutes ?? 0) +
    (data.lightMinutes ?? 0) +
    (data.awakeMinutes ?? 0)
  );
}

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
    timezone: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .refine(isValidTimezone, "Invalid timezone")
      .optional(),
  })
  .superRefine((data, ctx) => {
    const duration = sleepDurationMinutes(data.bedtime, data.wakeTime);
    if (duration === null || new Date(data.wakeTime) <= new Date(data.bedtime)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Wake time must be after bedtime",
        path: ["wakeTime"],
      });
      return;
    }
    if (duration < 1 || duration > MAX_SLEEP_MINUTES) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Sleep duration must be 24 hours or less",
        path: ["wakeTime"],
      });
      return;
    }
    if (data.latencyMinutes != null && data.latencyMinutes > duration) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Fall-asleep time cannot exceed sleep duration",
        path: ["latencyMinutes"],
      });
    }
    if (sleepStageTotal(data) > duration) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Sleep stages cannot exceed total duration",
        path: ["deepMinutes"],
      });
    }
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
    timezone: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .refine(isValidTimezone, "Invalid timezone")
      .optional(),
  })
  .superRefine((data, ctx) => {
    const duration = sleepDurationMinutes(data.bedtime, data.wakeTime);
    if (duration === null) return;
    if (new Date(data.wakeTime!) <= new Date(data.bedtime!)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Wake time must be after bedtime",
        path: ["wakeTime"],
      });
      return;
    }
    if (duration < 1 || duration > MAX_SLEEP_MINUTES) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Sleep duration must be 24 hours or less",
        path: ["wakeTime"],
      });
      return;
    }
    if (data.latencyMinutes != null && data.latencyMinutes > duration) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Fall-asleep time cannot exceed sleep duration",
        path: ["latencyMinutes"],
      });
    }
    if (sleepStageTotal(data) > duration) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Sleep stages cannot exceed total duration",
        path: ["deepMinutes"],
      });
    }
  });
