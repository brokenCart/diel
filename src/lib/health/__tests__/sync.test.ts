import { describe, expect, it } from "vitest";
import {
  clampEditedAt,
  CURSOR_OVERLAP_MS,
  decodeCursor,
  emptyCursor,
  encodeCursor,
  nextCursor,
  resolveConflict,
  ZERO_UUID,
} from "@/lib/health/sync";
import { SYNC_COLLECTIONS, type SyncCollection } from "@/lib/sync-types";
import { syncPushSchema } from "@/lib/validators/sync";

const now = new Date("2026-12-18T12:00:00.000Z");
const id = "11111111-1111-4111-8111-111111111111";

describe("sync cursor", () => {
  it("round-trips", () => {
    const cursor = { ...emptyCursor(), water: { at: now.toISOString(), id } };
    expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
  });

  it("restarts from the beginning when unreadable", () => {
    expect(decodeCursor(null)).toEqual(emptyCursor());
    expect(decodeCursor("%%%")).toEqual(emptyCursor());
    expect(decodeCursor(btoa('{"water":{"at":"x","id":"1; drop table"}}'))).toEqual(
      emptyCursor()
    );
  });

  const at = (ms: number) => new Date(now.getTime() + ms);
  const noRows = {
    water: [], food: [], exercise: [], sleep: [], presets: [], favorites: [], templates: [],
  };

  it("holds every table in place until all of them are read", () => {
    const start = { ...emptyCursor(), sleep: { at: at(-5000).toISOString(), id } };
    const { cursor, hasMore } = nextCursor(
      start,
      {
        ...noRows,
        water: [{ id, updatedAt: at(-3000) }, { id, updatedAt: at(-2000) }],
        food: [{ id, updatedAt: at(-1000) }],
      },
      2,
      now
    );
    expect(hasMore).toBe(true);
    expect(cursor).toEqual({
      ...emptyCursor(),
      water: { at: at(-2000).toISOString(), id },
      food: { at: at(-1000).toISOString(), id },
      sleep: start.sleep,
      startedAt: now.toISOString(),
    });
  });

  it("steps back from the start of the pull once everything is read", () => {
    const restart = { at: at(-CURSOR_OVERLAP_MS).toISOString(), id: ZERO_UUID };
    const inProgress = { ...emptyCursor(), startedAt: now.toISOString() };
    const { cursor, hasMore } = nextCursor(inProgress, noRows, 2, at(60_000));
    expect(hasMore).toBe(false);
    expect(cursor.water).toEqual(restart);
    expect(cursor.templates).toEqual(restart);
    expect(cursor.startedAt).toBeNull();
  });

  it("reads a large import made seconds ago once", () => {
    const rows = (count: number) =>
      Array.from({ length: count }, (_, index) => ({ id, updatedAt: at(index - 5000) }));
    const tables = { ...noRows, water: rows(95), food: rows(42), sleep: rows(11) };
    let cursor = emptyCursor();
    let pulls = 0;
    let read = 0;
    for (let more = true; more && pulls < 100; pulls++) {
      const pages = Object.fromEntries(
        SYNC_COLLECTIONS.map((name) => {
          const from = cursor[name] ? Date.parse(cursor[name].at) : -Infinity;
          const list: { id: string; updatedAt: Date }[] = tables[name];
          return [name, list.filter((row) => row.updatedAt.getTime() > from).slice(0, 10)];
        })
      ) as Record<SyncCollection, { id: string; updatedAt: Date }[]>;
      read += Object.values(pages).flat().length;
      ({ cursor, hasMore: more } = nextCursor(cursor, pages, 10, now));
    }
    expect(read).toBe(95 + 42 + 11);
    expect(pulls).toBe(10);
  });
});

describe("conflicts", () => {
  it("keeps the newest edit", () => {
    const earlier = new Date(now.getTime() - 1);
    expect(resolveConflict(null, now)).toBe("apply");
    expect(resolveConflict(earlier, now)).toBe("apply");
    expect(resolveConflict(now, earlier)).toBe("stale");
    expect(resolveConflict(now, now)).toBe("duplicate");
  });

  it("limits clocks that run ahead to server time", () => {
    expect(clampEditedAt("2030-01-01T00:00:00.000Z", now)).toEqual(now);
    expect(clampEditedAt("2026-12-18T11:00:00.000Z", now).toISOString()).toBe(
      "2026-12-18T11:00:00.000Z"
    );
  });
});

describe("push payload", () => {
  it("needs an account and well-formed mutations", () => {
    const mutation = {
      domain: "water",
      op: "delete",
      id,
      editedAt: now.toISOString(),
    };
    expect(
      syncPushSchema.safeParse({ userId: "u", mutations: [mutation] }).success
    ).toBe(true);
    expect(syncPushSchema.safeParse({ mutations: [mutation] }).success).toBe(false);
    expect(
      syncPushSchema.safeParse({
        userId: "u",
        mutations: [{ ...mutation, domain: "user" }],
      }).success
    ).toBe(false);
  });
});
