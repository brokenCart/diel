import Dexie, { type EntityTable } from "dexie";
import type { SyncRecords } from "@/lib/sync-types";
import type { UserPreferencesDto } from "@/lib/types";
import type { SyncMutation } from "@/lib/validators/sync";

const DB_PREFIX = "diel-user-";

/** A change waiting to reach the server. One per entry: a newer change replaces it. */
export interface OutboxItem extends SyncMutation {
  /** Changes on every write, so a finished push only clears what it sent. */
  token: string;
  queuedAt: number;
}

export interface SyncMeta {
  key: "sync";
  cursor: string;
  preferences: UserPreferencesDto;
  /** False until every page of the first pull has arrived. */
  ready: boolean;
  lastSyncedAt: string | null;
}

/** One user's copy of their data on this device. */
export class DielDatabase extends Dexie {
  water!: EntityTable<SyncRecords["water"], "id">;
  food!: EntityTable<SyncRecords["food"], "id">;
  exercise!: EntityTable<SyncRecords["exercise"], "id">;
  sleep!: EntityTable<SyncRecords["sleep"], "id">;
  presets!: EntityTable<SyncRecords["presets"], "id">;
  favorites!: EntityTable<SyncRecords["favorites"], "id">;
  templates!: EntityTable<SyncRecords["templates"], "id">;
  outbox!: EntityTable<OutboxItem, "id">;
  meta!: EntityTable<SyncMeta, "key">;

  constructor(readonly userId: string) {
    super(`${DB_PREFIX}${userId}`);
    this.version(1).stores({
      water: "id, loggedAt",
      food: "id, loggedAt",
      exercise: "id, startedAt",
      sleep: "id, sleepDate",
      presets: "id",
      favorites: "id",
      templates: "id",
      outbox: "id, queuedAt",
      meta: "key",
    });
  }
}

/** Users with data on this device. */
export async function listOfflineUserIds(): Promise<string[]> {
  const names = await Dexie.getDatabaseNames();
  return names
    .filter((name) => name.startsWith(DB_PREFIX))
    .map((name) => name.slice(DB_PREFIX.length));
}

export async function deleteOfflineData(userId: string): Promise<void> {
  await Dexie.delete(`${DB_PREFIX}${userId}`);
}

/** `crypto.randomUUID` is missing on plain http, such as a phone on the local network. */
export function newId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}
