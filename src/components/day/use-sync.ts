"use client";

import { liveQuery } from "dexie";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DielDatabase } from "@/lib/offline/db";
import { cachePagesOffline, requestBackgroundSync } from "@/lib/offline/service-worker";
import { syncDatabase, type SyncFailure, type SyncOutcome } from "@/lib/offline/sync";

const RETRY_MS = 30_000;

export interface SyncState {
  /** False when entries are not stored on this device and go straight to the server. */
  enabled: boolean;
  status: "syncing" | "synced" | SyncFailure;
  /** Changes on this device that have not reached the server. */
  pending: number;
  lastSyncedAt: string | null;
  /** Includes changes made before the call, even when a sync is already running. */
  sync: () => Promise<SyncFailure | null>;
  /** Sends waiting changes, if any, and returns how many are left. */
  flush: () => Promise<number>;
}

/** Keeps the offline copy in step with the server while the app is open. */
export function useSync(
  db: DielDatabase,
  onRejected: (reason: string) => void,
  enabled: boolean
): SyncState {
  const [status, setStatus] = useState<SyncState["status"]>("syncing");
  const [queue, setQueue] = useState<{ pending: number; lastSyncedAt: string | null }>({
    pending: 0,
    lastSyncedAt: null,
  });
  const running = useRef<Promise<SyncOutcome> | null>(null);
  const next = useRef<Promise<SyncOutcome> | null>(null);
  const pagesCached = useRef(false);

  const sync = useCallback(async () => {
    async function run(): Promise<SyncOutcome> {
      setStatus("syncing");
      const outcome = await syncDatabase(db);
      setStatus(outcome.failure ?? "synced");
      if (!outcome.failure && !pagesCached.current) {
        pagesCached.current = true;
        void cachePagesOffline(db.userId);
      }
      if (outcome.rejected.length === 1) {
        onRejected(outcome.rejected[0]);
      } else if (outcome.rejected.length > 1) {
        onRejected(
          `${outcome.rejected.length} entries were not saved. ${outcome.rejected[0]}`
        );
      }
      return outcome;
    }
    function start(): Promise<SyncOutcome> {
      running.current = run().finally(() => {
        running.current = null;
      });
      return running.current;
    }

    if (!running.current) return (await start()).failure;
    // The running sync may have read the queue already, so one more follows it.
    next.current ??= running.current.then(() => {
      next.current = null;
      return start();
    });
    return (await next.current).failure;
  }, [db, onRejected]);

  const flush = useCallback(async () => {
    if ((await db.outbox.count()) > 0) await sync();
    return db.outbox.count();
  }, [db, sync]);

  useEffect(() => {
    const subscription = liveQuery(async () => ({
      pending: await db.outbox.count(),
      lastSyncedAt: (await db.meta.get("sync"))?.lastSyncedAt ?? null,
    })).subscribe({ next: setQueue, error: () => undefined });
    return () => subscription.unsubscribe();
  }, [db]);

  useEffect(() => {
    if (!enabled) return;
    const handleVisible = () => {
      if (document.visibilityState === "visible") void sync();
    };
    const handleOnline = () => void sync();
    const handleOffline = () => setStatus("offline");

    void sync();
    document.addEventListener("visibilitychange", handleVisible);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      document.removeEventListener("visibilitychange", handleVisible);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [db, sync, enabled]);

  const failed = enabled && (status === "offline" || status === "server");
  const hasPending = queue.pending > 0;
  useEffect(() => {
    if (enabled && hasPending) void requestBackgroundSync();
  }, [enabled, hasPending]);
  useEffect(() => {
    if (!failed) return;
    const timer = setTimeout(() => void sync(), RETRY_MS);
    return () => clearTimeout(timer);
  }, [failed, sync]);

  return useMemo(
    () => ({ enabled, status, ...queue, sync, flush }),
    [enabled, status, queue, sync, flush]
  );
}
