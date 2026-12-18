import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { APP_CONFIG } from "@/lib/config";
import { DielDatabase } from "@/lib/offline/db";
import { readDay } from "@/lib/offline/day";
import { removeEntry, saveEntry } from "@/lib/offline/entries";
import { syncDatabase } from "@/lib/offline/sync";
import {
  SYNC_COLLECTIONS,
  type SyncChanges,
  type SyncPullResponse,
  type SyncPushResult,
} from "@/lib/sync-types";
import { MAX_PUSH_MUTATIONS, type SyncMutation } from "@/lib/validators/sync";

const DRINK = { amountMl: 250, beverageType: "coffee" };
const preferences = { userId: "u1", ...APP_CONFIG.defaultGoals };

let db: DielDatabase;
let userCount = 0;

function pullPage(
  changes: Partial<SyncChanges> = {},
  overrides: Partial<SyncPullResponse> = {}
): SyncPullResponse {
  const empty = Object.fromEntries(
    SYNC_COLLECTIONS.map((name) => [name, { upserts: [], deletes: [] }])
  ) as unknown as SyncChanges;
  return {
    changes: { ...empty, ...changes },
    preferences,
    cursor: "c1",
    hasMore: false,
    ...overrides,
  };
}

/** A server that answers pushes with `onPush` and pulls with `pages` in order. */
function serve({
  onPush = (mutation) => ({ id: mutation.id, status: "applied", record: null }),
  pages = [],
}: {
  onPush?: (mutation: SyncMutation) => SyncPushResult | Promise<SyncPushResult>;
  pages?: SyncPullResponse[];
} = {}) {
  const pushed: SyncMutation[] = [];
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method !== "POST") return Response.json(pages.shift() ?? pullPage());
    const { mutations } = JSON.parse(String(init.body)) as { mutations: SyncMutation[] };
    pushed.push(...mutations);
    return Response.json({ results: await Promise.all(mutations.map(onPush)) });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { pushed, fetchMock };
}

beforeEach(() => {
  db = new DielDatabase(`test-${++userCount}`);
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await db.delete();
});

describe("offline entries", () => {
  it("stores a computed record and queues it", async () => {
    const { log } = await saveEntry(db, "water", DRINK);
    expect(await db.water.get(log.id)).toMatchObject({
      amountMl: 250,
      effectiveMl: 200,
      notes: null,
    });
    expect(await db.outbox.get(log.id)).toMatchObject({ op: "upsert", domain: "water" });
  });

  it("refuses invalid entries with the form's message", async () => {
    await expect(
      saveEntry(db, "sleep", {
        bedtime: "2026-12-18T07:00:00.000Z",
        wakeTime: "2026-12-18T06:00:00.000Z",
      })
    ).rejects.toThrow("Wake time must be after bedtime");
    expect(await db.outbox.count()).toBe(0);
  });

  it("finds personal records without the server", async () => {
    const workout = (weightKg: number) => ({
      title: "Push",
      durationMinutes: 40,
      sets: [{ exerciseName: "Bench", setNumber: 1, reps: 5, weightKg }],
    });
    expect((await saveEntry(db, "exercise", workout(60))).prCount).toBe(0);
    expect((await saveEntry(db, "exercise", workout(70))).prCount).toBe(1);
  });

  it("replaces a waiting create with its delete, dated later", async () => {
    const { log } = await saveEntry(db, "water", DRINK);
    const created = await db.outbox.get(log.id);
    await removeEntry(db, "water", log.id);
    const queued = await db.outbox.toArray();
    expect(queued).toHaveLength(1);
    expect(queued[0].op).toBe("delete");
    expect(queued[0].editedAt > created!.editedAt).toBe(true);
    expect(await db.water.count()).toBe(0);
  });
});

describe("syncDatabase", () => {
  it("is not readable until the last page of the first pull", async () => {
    const { log } = await saveEntry(db, "water", DRINK);
    const record = (await db.water.get(log.id))!;
    await db.water.clear();
    await db.outbox.clear();
    expect(await readDay(db, "2026-12-18", 0)).toBeNull();

    const { fetchMock } = serve({
      pages: [
        pullPage({ water: { upserts: [record], deletes: [] } }, { hasMore: true }),
        pullPage({}, { cursor: "c2" }),
      ],
    });
    expect(await syncDatabase(db)).toEqual({ failure: null, rejected: [] });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1][0])).toContain("cursor=c1");

    const day = await readDay(db, record.loggedAt.slice(0, 10), 0);
    expect(day?.data.summary.water.effectiveMl).toBe(200);
  });

  it("keeps the queue when offline and when a push fails", async () => {
    await saveEntry(db, "water", DRINK);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    expect((await syncDatabase(db)).failure).toBe("offline");
    expect(await db.outbox.count()).toBe(1);

    serve({ onPush: ({ id }) => ({ id, status: "failed", record: null }) });
    expect((await syncDatabase(db)).failure).toBe("server");
    expect(await db.outbox.count()).toBe(1);
    expect(await db.water.count()).toBe(1);
  });

  it("stops without losing the queue when signed in as someone else", async () => {
    await saveEntry(db, "water", DRINK);
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({}, { status: 409 })));
    expect((await syncDatabase(db)).failure).toBe("signed-out");
    expect(await db.outbox.count()).toBe(1);
  });

  it("drops refused entries and reports why", async () => {
    await saveEntry(db, "water", DRINK);
    serve({
      onPush: ({ id }) => ({ id, status: "rejected", record: null, error: "Bad entry" }),
    });
    expect(await syncDatabase(db)).toEqual({ failure: null, rejected: ["Bad entry"] });
    expect(await db.outbox.count()).toBe(0);
    expect(await db.water.count()).toBe(0);
  });

  it("takes the server's version when its edit is newer", async () => {
    const { log } = await saveEntry(db, "water", DRINK);
    const server = { ...(await db.water.get(log.id))!, amountMl: 999 };
    serve({ onPush: ({ id }) => ({ id, status: "stale", record: server }) });
    await syncDatabase(db);
    expect((await db.water.get(log.id))?.amountMl).toBe(999);
    expect(await db.outbox.count()).toBe(0);
  });

  it("sends a delete made while its create was in flight", async () => {
    const { log } = await saveEntry(db, "water", DRINK);
    const record = (await db.water.get(log.id))!;
    const { pushed } = serve({
      onPush: async ({ id, op }) => {
        if (op === "delete") return { id, status: "applied", record: null };
        await removeEntry(db, "water", id);
        return { id, status: "applied", record };
      },
    });
    await syncDatabase(db);
    expect(pushed.map((mutation) => mutation.op)).toEqual(["upsert", "delete"]);
    expect(await db.water.count()).toBe(0);
    expect(await db.outbox.count()).toBe(0);
  });

  it("applies remote deletes", async () => {
    const { log } = await saveEntry(db, "water", DRINK);
    const record = (await db.water.get(log.id))!;
    serve({
      onPush: ({ id }) => ({ id, status: "applied", record }),
      pages: [pullPage({ water: { upserts: [], deletes: [log.id] } })],
    });
    await syncDatabase(db);
    expect(await db.water.count()).toBe(0);
  });

  it("sends and fetches everything else when one entry keeps failing", async () => {
    const { log: broken } = await saveEntry(db, "water", DRINK);
    const { log: remote } = await saveEntry(db, "water", DRINK);
    const record = (await db.water.get(remote.id))!;
    await db.water.delete(remote.id);
    await db.outbox.delete(remote.id);
    for (let i = 0; i < MAX_PUSH_MUTATIONS + 5; i++) await saveEntry(db, "water", DRINK);

    const { pushed } = serve({
      onPush: ({ id }) => ({
        id,
        status: id === broken.id ? "failed" : "applied",
        record: null,
      }),
      pages: [pullPage({ water: { upserts: [record], deletes: [] } })],
    });

    expect((await syncDatabase(db)).failure).toBe("server");
    expect(pushed).toHaveLength(MAX_PUSH_MUTATIONS + 6);
    expect(await db.outbox.toCollection().primaryKeys()).toEqual([broken.id]);
    expect(await db.water.get(remote.id)).toBeDefined();
  });
});
