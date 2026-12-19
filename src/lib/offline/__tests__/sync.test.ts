import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { APP_CONFIG } from "@/lib/config";
import { DielDatabase } from "@/lib/offline/db";
import { readAnalytics, readPersonalRecords } from "@/lib/offline/analytics";
import { readDay } from "@/lib/offline/day";
import {
  removeEntry,
  removeFavorite,
  removePreset,
  removeTemplate,
  saveEntry,
  saveFavorite,
  savePreferences,
  savePreset,
  saveTemplate,
} from "@/lib/offline/entries";
import { syncDatabase } from "@/lib/offline/sync";
import {
  SYNC_COLLECTIONS,
  type SyncChanges,
  type SyncPullResponse,
  type SyncPushResult,
} from "@/lib/sync-types";
import {
  MAX_PUSH_MUTATIONS,
  PREFERENCES_SYNC_ID,
  type SyncMutation,
} from "@/lib/validators/sync";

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

describe("offline editing, secondary entities, and analytics", () => {
  it("edits an existing entry with bumped editedAt and preserves PR flags", async () => {
    const first = await saveEntry(db, "water", DRINK);
    const before = await db.water.get(first.log.id);
    await saveEntry(db, "water", {
      id: first.log.id,
      amountMl: 500,
      beverageType: "water",
    });
    const after = await db.water.get(first.log.id);
    expect(after?.amountMl).toBe(500);
    expect(Date.parse(after!.editedAt)).toBeGreaterThan(Date.parse(before!.editedAt));

    await saveEntry(db, "exercise", {
      title: "Base",
      durationMinutes: 30,
      sets: [{ exerciseName: "Squat", setNumber: 1, reps: 5, weightKg: 80 }],
    });
    const prWorkout = await saveEntry(db, "exercise", {
      title: "PR Day",
      durationMinutes: 40,
      sets: [{ exerciseName: "Squat", setNumber: 1, reps: 5, weightKg: 100 }],
    });
    expect(prWorkout.prCount).toBe(1);

    const edited = await saveEntry(db, "exercise", {
      id: prWorkout.log.id,
      title: "PR Day Updated",
      durationMinutes: 45,
      sets: [{ exerciseName: "Squat", setNumber: 1, reps: 5, weightKg: 100 }],
    });
    expect(edited.prCount).toBe(1);
  });

  it("creates a local favorite once when logging food with saveAsFavorite", async () => {
    const { log } = await saveEntry(db, "food", {
      mealType: "breakfast",
      name: "Oats",
      calories: 320,
      proteinG: 12,
      carbsG: 54,
      fatG: 6,
      saveAsFavorite: true,
    });
    expect(await db.favorites.count()).toBe(1);
    const foodMutation = await db.outbox.get(log.id);
    expect((foodMutation?.data as { saveAsFavorite?: boolean }).saveAsFavorite).toBe(
      false
    );
    const fav = (await db.favorites.toArray())[0];
    expect(await db.outbox.get(fav.id)).toMatchObject({
      domain: "favorites",
      op: "upsert",
    });
  });

  it("queues preset, favorite, and template creates and deletes offline", async () => {
    const preset = await savePreset(db, {
      label: "Bottle",
      amountMl: 750,
      beverageType: "water",
    });
    expect(await db.presets.get(preset.id)).toMatchObject({ label: "Bottle" });
    await removePreset(db, preset.id);
    expect(await db.presets.get(preset.id)).toBeUndefined();
    expect(await db.outbox.get(preset.id)).toMatchObject({
      domain: "presets",
      op: "delete",
    });

    const fav = await saveFavorite(db, {
      name: "Yogurt Bowl",
      mealType: "snack",
      calories: 250,
      proteinG: 20,
      carbsG: 25,
      fatG: 6,
    });
    expect(await db.favorites.get(fav.id)).toMatchObject({ name: "Yogurt Bowl" });
    await removeFavorite(db, fav.id);
    expect(await db.favorites.get(fav.id)).toBeUndefined();
    expect(await db.outbox.get(fav.id)).toMatchObject({
      domain: "favorites",
      op: "delete",
    });

    const tpl = await saveTemplate(db, {
      name: "Push",
      category: "strength",
      exercises: [{ exerciseName: "Bench", targetSets: 3, targetReps: 8 }],
    });
    expect(await db.templates.get(tpl.id)).toMatchObject({ name: "Push" });
    await removeTemplate(db, tpl.id);
    expect(await db.templates.get(tpl.id)).toBeUndefined();
    expect(await db.outbox.get(tpl.id)).toMatchObject({
      domain: "templates",
      op: "delete",
    });
  });

  it("merges offline preference patches and preserves them across pulls", async () => {
    await db.meta.put({
      key: "sync",
      cursor: "c1",
      preferences,
      ready: true,
      lastSyncedAt: null,
    });

    await savePreferences(db, { waterGoalMl: 3100 });
    await savePreferences(db, { sleepGoalMinutes: 510 });

    const queued = await db.outbox.get(PREFERENCES_SYNC_ID);
    expect(queued?.data).toEqual({ waterGoalMl: 3100, sleepGoalMinutes: 510 });

    serve({
      onPush: (mutation) => ({
        id: mutation.id,
        status: "failed",
        record: null,
      }),
      pages: [pullPage({}, { preferences: { ...preferences, waterGoalMl: 2500 } })],
    });
    await syncDatabase(db);

    const metaAfter = await db.meta.get("sync");
    expect(metaAfter?.preferences.waterGoalMl).toBe(3100);
    expect(metaAfter?.preferences.sleepGoalMinutes).toBe(510);
  });

  it("computes analytics and personal records from IndexedDB", async () => {
    await db.meta.put({
      key: "sync",
      cursor: "c1",
      preferences,
      ready: true,
      lastSyncedAt: null,
    });

    await saveEntry(db, "water", {
      amountMl: 500,
      beverageType: "water",
      loggedAt: "2026-12-18T10:00:00.000Z",
    });
    await saveEntry(db, "exercise", {
      title: "Leg Day",
      category: "strength",
      durationMinutes: 50,
      startedAt: "2026-12-18T12:00:00.000Z",
      sets: [
        { exerciseName: "Squat", setNumber: 1, reps: 5, weightKg: 100 },
        { exerciseName: "Squat", setNumber: 2, reps: 5, weightKg: 50, isWarmup: true },
      ],
    });

    const analytics = await readAnalytics(db, "7d", "2026-12-18", 0);
    expect(analytics?.summary.water.total).toBe(500);
    expect(analytics?.summary.exercise.totalVolumeKg).toBe(500);

    const prs = await readPersonalRecords(db);
    expect(prs).toHaveLength(1);
    expect(prs?.[0]).toMatchObject({
      exerciseName: "Squat",
      bestWeightKg: 100,
      bestReps: 5,
    });
  });

  it("bumps secondary editedAt on in-flight re-edit and pushes templates before workouts", async () => {
    const template = await saveTemplate(db, {
      name: "Upper",
      category: "strength",
      exercises: [{ exerciseName: "Bench", targetSets: 3, targetReps: 8 }],
    });
    const { log } = await saveEntry(db, "exercise", {
      title: "Upper Session",
      durationMinutes: 40,
      templateId: template.id,
      sets: [{ exerciseName: "Bench", setNumber: 1, reps: 8, weightKg: 60 }],
    });

    const templateRecord = (await db.templates.get(template.id))!;
    const exerciseRecord = (await db.exercise.get(log.id))!;
    const serverAt = new Date(Date.now() + 5000).toISOString();
    let reEdited = false;
    const { pushed } = serve({
      onPush: async (mutation) => {
        if (mutation.domain === "templates" && !reEdited) {
          reEdited = true;
          await saveTemplate(db, {
            id: template.id,
            name: "Upper v2",
            category: "strength",
            exercises: [{ exerciseName: "Bench", targetSets: 4, targetReps: 6 }],
          });
          return {
            id: mutation.id,
            status: "applied",
            record: { ...templateRecord, updatedAt: serverAt, editedAt: serverAt },
          };
        }
        return {
          id: mutation.id,
          status: "applied",
          record: mutation.domain === "exercise" ? exerciseRecord : null,
        };
      },
    });

    await syncDatabase(db);
    expect(pushed.slice(0, 2).map((m) => m.domain)).toEqual(["templates", "exercise"]);
    const secondTemplatePush = pushed.find(
      (m, index) => index >= 2 && m.domain === "templates"
    );
    expect(secondTemplatePush).toBeDefined();
    expect(Date.parse(secondTemplatePush!.editedAt)).toBeGreaterThan(Date.parse(serverAt));
    expect(await db.exercise.get(log.id)).toBeDefined();
  });
});
