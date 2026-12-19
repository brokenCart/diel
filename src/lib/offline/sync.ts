import {
  SYNC_COLLECTIONS,
  type SyncPullResponse,
  type SyncPushResponse,
  type SyncPushResult,
} from "@/lib/sync-types";
import type { UserPreferencesDto } from "@/lib/types";
import { MAX_PUSH_MUTATIONS, PREFERENCES_SYNC_ID } from "@/lib/validators/sync";
import type { DielDatabase, OutboxItem } from "./db";

const REQUEST_TIMEOUT_MS = 20_000;

export type SyncFailure = "offline" | "signed-out" | "server";

export interface SyncOutcome {
  failure: SyncFailure | null;
  /** Reasons the server refused entries. They are no longer on this device. */
  rejected: string[];
}

class SyncError extends Error {
  constructor(readonly failure: SyncFailure) {
    super(failure);
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new SyncError("offline");
  }
  // 409: signed in as someone else. Their session must not receive this queue.
  if (res.status === 401 || res.status === 409) throw new SyncError("signed-out");
  if (!res.ok) throw new SyncError("server");
  try {
    return (await res.json()) as T;
  } catch {
    throw new SyncError("server");
  }
}

async function settleResults(
  db: DielDatabase,
  sent: OutboxItem[],
  results: SyncPushResult[]
): Promise<{ rejected: string[]; failed: string[] }> {
  const rejected: string[] = [];
  const failed: string[] = [];
  const byId = new Map(results.map((result) => [result.id, result]));

  await db.transaction(
    "rw",
    [
      db.water,
      db.food,
      db.exercise,
      db.sleep,
      db.presets,
      db.favorites,
      db.templates,
      db.outbox,
      db.meta,
    ],
    async () => {
      for (const item of sent) {
        const result = byId.get(item.id);
        if (!result || result.status === "failed") {
          failed.push(item.id);
          continue;
        }
        if (result.status === "rejected") {
          rejected.push(result.error ?? "Could not save entry");
        }
        const pending = await db.outbox.get(item.id);
        // Changed again while the push was in flight. The newer change goes next;
        // bump its editedAt past the server timestamp so secondary collections without
        // a separate editedAt column are not overwritten as stale.
        if (pending && pending.token !== item.token) {
          if (result.record && typeof result.record === "object") {
            const rec = result.record as { updatedAt?: string; editedAt?: string };
            const updatedMs = rec.updatedAt ? Date.parse(rec.updatedAt) : Number.NaN;
            const editedMs = rec.editedAt ? Date.parse(rec.editedAt) : Number.NaN;
            const serverAt = Math.max(
              Number.isFinite(updatedMs) ? updatedMs : 0,
              Number.isFinite(editedMs) ? editedMs : 0
            );
            const pendingMs = Date.parse(pending.editedAt);
            if (serverAt > 0 && Number.isFinite(pendingMs) && pendingMs <= serverAt) {
              await db.outbox.put({
                ...pending,
                editedAt: new Date(serverAt + 1).toISOString(),
              });
            }
          }
          continue;
        }
        await db.outbox.delete(item.id);
        if (item.domain === "preferences") {
          if (result.record) {
            const meta = await db.meta.get("sync");
            if (meta) {
              await db.meta.put({
                ...meta,
                preferences: result.record as UserPreferencesDto,
              });
            }
          }
          continue;
        }
        if (result.record) await db.table(item.domain).put(result.record);
        else await db.table(item.domain).delete(item.id);
      }
    }
  );
  return { rejected, failed };
}

const SECONDARY_PUSH_DOMAINS = new Set([
  "preferences",
  "presets",
  "favorites",
  "templates",
]);

/**
 * Sends the queue, pushing settings/presets/favorites/templates before domain
 * logs (and oldest first within each tier) so workouts never outrun their templates.
 */
async function push(db: DielDatabase, rejected: string[]): Promise<boolean> {
  const failed = new Set<string>();
  for (;;) {
    const queued = await db.outbox
      .orderBy("queuedAt")
      .filter((item) => !failed.has(item.id))
      .toArray();
    if (queued.length === 0) return failed.size > 0;
    const secondary = queued.filter((item) => SECONDARY_PUSH_DOMAINS.has(item.domain));
    const logs = queued.filter((item) => !SECONDARY_PUSH_DOMAINS.has(item.domain));
    const batch = [...secondary, ...logs].slice(0, MAX_PUSH_MUTATIONS);

    const { results } = await request<SyncPushResponse>("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: db.userId,
        mutations: batch.map(({ domain, op, id, editedAt, data }) => ({
          domain,
          op,
          id,
          editedAt,
          data,
        })),
      }),
    });

    const settled = await settleResults(db, batch, results);
    rejected.push(...settled.rejected);
    for (const id of settled.failed) failed.add(id);
  }
}

async function applyPage(db: DielDatabase, page: SyncPullResponse): Promise<void> {
  const tables = SYNC_COLLECTIONS.map((name) => db.table(name));
  await db.transaction("rw", [...tables, db.outbox, db.meta], async () => {
    const pending = new Set(await db.outbox.toCollection().primaryKeys());

    for (const name of SYNC_COLLECTIONS) {
      const table = db.table<{ id: string; updatedAt: string }, string>(name);
      const { upserts, deletes } = page.changes[name];
      // Pulls overlap, so skip rows that are already here and avoid a re-render.
      const current = await table.bulkGet(upserts.map((row) => row.id));
      const changed = upserts.filter(
        (row, index) =>
          !pending.has(row.id) && current[index]?.updatedAt !== row.updatedAt
      );
      if (changed.length > 0) await table.bulkPut(changed);
      const removed = deletes.filter((id) => !pending.has(id));
      if (removed.length > 0) await table.bulkDelete(removed);
    }

    const meta = await db.meta.get("sync");
    const pendingPrefs = await db.outbox.get(PREFERENCES_SYNC_ID);
    const prefsPatch =
      pendingPrefs && pendingPrefs.data && typeof pendingPrefs.data === "object"
        ? (pendingPrefs.data as Partial<UserPreferencesDto>)
        : null;
    await db.meta.put({
      key: "sync",
      cursor: page.cursor,
      preferences: prefsPatch
        ? { ...page.preferences, ...prefsPatch }
        : page.preferences,
      ready: meta?.ready || !page.hasMore,
      lastSyncedAt: page.hasMore
        ? (meta?.lastSyncedAt ?? null)
        : new Date().toISOString(),
    });
  });
}

async function pull(db: DielDatabase): Promise<void> {
  for (;;) {
    const meta = await db.meta.get("sync");
    const params = new URLSearchParams({ userId: db.userId });
    if (meta) params.set("cursor", meta.cursor);
    const page = await request<SyncPullResponse>(`/api/sync?${params}`);
    await applyPage(db, page);
    if (!page.hasMore) return;
  }
}

/** One sync at a time across tabs and the service worker, where locks exist. */
async function exclusively<T>(db: DielDatabase, run: () => Promise<T>): Promise<T> {
  if (!navigator.locks) return run();
  return await navigator.locks.request(`sync-${db.name}`, run);
}

/** Sends queued changes, then fetches what changed elsewhere. Never throws. */
export function syncDatabase(db: DielDatabase): Promise<SyncOutcome> {
  return exclusively(db, async () => {
    const rejected: string[] = [];
    try {
      const incomplete = await push(db, rejected);
      await pull(db);
      return { failure: incomplete ? "server" : null, rejected };
    } catch (err) {
      if (!(err instanceof SyncError)) console.error("Sync failed", err);
      return { failure: err instanceof SyncError ? err.failure : "server", rejected };
    }
  });
}
