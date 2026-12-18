import type {
  ExerciseLogDto,
  FavoriteMealDto,
  FoodLogDto,
  SleepLogDto,
  UserPreferencesDto,
  WaterLogDto,
  WaterPresetDto,
  WorkoutTemplateDto,
} from "@/lib/types";

interface LogMeta {
  updatedAt: string;
  editedAt: string;
}

export interface SyncLogRecords {
  water: WaterLogDto & LogMeta;
  food: FoodLogDto & LogMeta;
  exercise: ExerciseLogDto & LogMeta;
  sleep: SleepLogDto & LogMeta;
}

export interface SyncRecords extends SyncLogRecords {
  presets: WaterPresetDto & { updatedAt: string };
  favorites: FavoriteMealDto & { createdAt: string; updatedAt: string };
  templates: WorkoutTemplateDto & { updatedAt: string };
}

export type SyncCollection = keyof SyncRecords;

export const SYNC_COLLECTIONS = [
  "water",
  "food",
  "exercise",
  "sleep",
  "presets",
  "favorites",
  "templates",
] as const satisfies readonly SyncCollection[];

export interface SyncChangeSet<T> {
  upserts: T[];
  deletes: string[];
}

export type SyncChanges = {
  [C in SyncCollection]: SyncChangeSet<SyncRecords[C]>;
};

export interface SyncPullResponse {
  changes: SyncChanges;
  preferences: UserPreferencesDto;
  cursor: string;
  hasMore: boolean;
}

export interface SyncPushResult {
  id: string;
  /**
   * `applied`: stored. `stale`: the server has a newer edit. `rejected`: never
   * valid, drop it. `failed`: try again later.
   */
  status: "applied" | "stale" | "rejected" | "failed";
  /** The server's version after the push. Null when the entry is deleted or unknown. */
  record: SyncRecords[SyncCollection] | UserPreferencesDto | null;
  error?: string;
}

export interface SyncPushResponse {
  results: SyncPushResult[];
}
