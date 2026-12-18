import { z } from "zod";
import { SYNC_COLLECTIONS, type SyncCollection } from "@/lib/sync-types";

export const ZERO_UUID = "00000000-0000-0000-0000-000000000000";

/**
 * How far a completed pull steps back from its start. A slow transaction can commit a row
 * stamped before rows already pulled, and this makes the next pull see it.
 */
export const CURSOR_OVERLAP_MS = 30_000;

/** Last row seen in one table, ordered by change time and then id. */
export interface TableCursor {
  at: string;
  id: string;
}

export type SyncCursor = Record<SyncCollection, TableCursor | null> & {
  /** When the pull in progress began. Null between pulls. */
  startedAt: string | null;
};

const tableCursorSchema = z
  .object({ at: z.string().datetime(), id: z.string().uuid() })
  .nullable();

const cursorSchema = z
  .object(
    Object.fromEntries(
      SYNC_COLLECTIONS.map((name) => [name, tableCursorSchema])
    ) as Record<SyncCollection, typeof tableCursorSchema>
  )
  .extend({ startedAt: z.string().datetime().nullable() });

export function emptyCursor(): SyncCursor {
  return {
    ...(Object.fromEntries(SYNC_COLLECTIONS.map((name) => [name, null])) as Record<
      SyncCollection,
      null
    >),
    startedAt: null,
  };
}

export function encodeCursor(cursor: SyncCursor): string {
  return btoa(JSON.stringify(cursor));
}

/** An unreadable cursor restarts the sync from the beginning. */
export function decodeCursor(value: string | null): SyncCursor {
  if (!value) return emptyCursor();
  try {
    const parsed = cursorSchema.safeParse(JSON.parse(atob(value)));
    return parsed.success ? parsed.data : emptyCursor();
  } catch {
    return emptyCursor();
  }
}

/**
 * Where the next page starts, given pages read at `now`. Every table is read on
 * every page, so tables that finish early hold their place until the rest do.
 * Stepping back sooner would keep re-reading the rows of a large recent import.
 */
export function nextCursor(
  cursor: SyncCursor,
  pages: Record<SyncCollection, readonly { id: string; updatedAt: Date }[]>,
  pageSize: number,
  now: Date
): { cursor: SyncCursor; hasMore: boolean } {
  const startedAt = cursor.startedAt ?? now.toISOString();
  const hasMore = SYNC_COLLECTIONS.some((name) => pages[name].length >= pageSize);
  const restart: TableCursor = {
    at: new Date(Date.parse(startedAt) - CURSOR_OVERLAP_MS).toISOString(),
    id: ZERO_UUID,
  };

  const next = emptyCursor();
  for (const name of SYNC_COLLECTIONS) {
    const last = pages[name].at(-1);
    if (!hasMore) next[name] = restart;
    else if (last) next[name] = { at: last.updatedAt.toISOString(), id: last.id };
    else next[name] = cursor[name];
  }
  next.startedAt = hasMore ? startedAt : null;
  return { cursor: next, hasMore };
}

export type ConflictOutcome = "apply" | "duplicate" | "stale";

/** Last write wins. The same edit arriving twice is a retry, not a conflict. */
export function resolveConflict(
  existingEditedAt: Date | null,
  incomingEditedAt: Date
): ConflictOutcome {
  if (!existingEditedAt) return "apply";
  const diff = incomingEditedAt.getTime() - existingEditedAt.getTime();
  if (diff === 0) return "duplicate";
  return diff > 0 ? "apply" : "stale";
}

/** A device clock running ahead must not win every later conflict. */
export function clampEditedAt(editedAt: string, now: Date): Date {
  return new Date(Math.min(Date.parse(editedAt), now.getTime()));
}
