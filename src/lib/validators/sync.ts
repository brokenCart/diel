import { z } from "zod";
import { createExerciseLogSchema } from "./exercise";
import { createFoodLogSchema } from "./food";
import { createSleepLogSchema } from "./sleep";
import { createWaterLogSchema } from "./water";

export const SYNC_DOMAINS = ["water", "food", "exercise", "sleep"] as const;
export type SyncDomain = (typeof SYNC_DOMAINS)[number];

/** Largest push a client sends and the server accepts. */
export const MAX_PUSH_MUTATIONS = 50;

/** The entry schemas, shared by the offline queue and the sync endpoint. */
export const LOG_SCHEMAS = {
  water: createWaterLogSchema,
  food: createFoodLogSchema,
  exercise: createExerciseLogSchema,
  sleep: createSleepLogSchema,
} as const;

export type LogInput<D extends SyncDomain> = z.output<(typeof LOG_SCHEMAS)[D]>;

/**
 * One queued change. `data` is checked per entry with `LOG_SCHEMAS`, so a bad
 * entry is rejected on its own instead of blocking the whole push.
 */
export const syncMutationSchema = z.object({
  domain: z.enum(SYNC_DOMAINS),
  op: z.enum(["upsert", "delete"]),
  id: z.string().uuid(),
  editedAt: z.string().datetime(),
  data: z.unknown().optional(),
});

export const syncPushSchema = z.object({
  /** The account the queue belongs to. Must match the session. */
  userId: z.string().min(1),
  mutations: z.array(syncMutationSchema).min(1).max(MAX_PUSH_MUTATIONS),
});

export type SyncMutation = z.infer<typeof syncMutationSchema>;
