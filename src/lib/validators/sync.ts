import { z } from "zod";
import { createExerciseLogSchema, createWorkoutTemplateSchema } from "./exercise";
import { createFavoriteMealSchema, createFoodLogSchema } from "./food";
import { updatePreferencesSchema } from "./preferences";
import { createSleepLogSchema } from "./sleep";
import { createWaterLogSchema, createWaterPresetSchema } from "./water";

export const SYNC_DOMAINS = ["water", "food", "exercise", "sleep"] as const;
export type SyncDomain = (typeof SYNC_DOMAINS)[number];

export const SECONDARY_SYNC_DOMAINS = [
  "presets",
  "favorites",
  "templates",
  "preferences",
] as const;
export type SecondarySyncDomain = (typeof SECONDARY_SYNC_DOMAINS)[number];

export const ALL_SYNC_DOMAINS = [
  ...SYNC_DOMAINS,
  ...SECONDARY_SYNC_DOMAINS,
] as const;
export type SyncMutationDomain = (typeof ALL_SYNC_DOMAINS)[number];

export const PREFERENCES_SYNC_ID = "preferences";

/** Largest push a client sends and the server accepts. */
export const MAX_PUSH_MUTATIONS = 50;

/** The entry schemas, shared by the offline queue and the sync endpoint. */
export const LOG_SCHEMAS = {
  water: createWaterLogSchema,
  food: createFoodLogSchema,
  exercise: createExerciseLogSchema,
  sleep: createSleepLogSchema,
} as const;

export const SECONDARY_SCHEMAS = {
  presets: createWaterPresetSchema,
  favorites: createFavoriteMealSchema,
  templates: createWorkoutTemplateSchema,
  preferences: updatePreferencesSchema,
} as const;

export type LogInput<D extends SyncDomain> = z.output<(typeof LOG_SCHEMAS)[D]>;
export type SecondaryInput<D extends SecondarySyncDomain> = z.output<
  (typeof SECONDARY_SCHEMAS)[D]
>;

const uuidSchema = z.string().uuid();

/**
 * One queued change. `data` is checked per entry with `LOG_SCHEMAS` or
 * `SECONDARY_SCHEMAS`, so a bad entry is rejected on its own instead of
 * blocking the whole push.
 */
export const syncMutationSchema = z
  .object({
    domain: z.enum(ALL_SYNC_DOMAINS),
    op: z.enum(["upsert", "delete"]),
    id: z.string().min(1),
    editedAt: z.string().datetime(),
    data: z.unknown().optional(),
  })
  .refine(
    (val) => {
      if (val.domain === "preferences") {
        return val.id === PREFERENCES_SYNC_ID && val.op === "upsert";
      }
      return uuidSchema.safeParse(val.id).success;
    },
    {
      message: "Invalid sync mutation id or operation",
      path: ["id"],
    }
  );

export const syncPushSchema = z.object({
  /** The account the queue belongs to. Must match the session. */
  userId: z.string().min(1),
  mutations: z.array(syncMutationSchema).min(1).max(MAX_PUSH_MUTATIONS),
});

export type SyncMutation = z.infer<typeof syncMutationSchema>;
