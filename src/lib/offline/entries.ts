import {
  exerciseValues,
  foodValues,
  setValues,
  sleepValues,
  waterValues,
} from "@/lib/health/log-values";
import type { SyncLogRecords } from "@/lib/sync-types";
import { LOG_SCHEMAS, type LogInput, type SyncDomain } from "@/lib/validators/sync";
import { newId, type DielDatabase } from "./db";

/** Dates become ISO strings, as they would in a server response. */
function toWire<T>(value: T): unknown {
  return JSON.parse(JSON.stringify(value));
}

async function buildRecord(
  db: DielDatabase,
  domain: SyncDomain,
  id: string,
  data: LogInput<SyncDomain>,
  now: Date
): Promise<SyncLogRecords[SyncDomain]> {
  const base = { id, updatedAt: now, editedAt: now };
  switch (domain) {
    case "water":
      return toWire({
        ...base,
        ...waterValues(data as LogInput<"water">, now),
      }) as SyncLogRecords["water"];
    case "food":
      return toWire({
        ...base,
        ...foodValues(data as LogInput<"food">, now),
      }) as SyncLogRecords["food"];
    case "sleep": {
      const meta = await db.meta.get("sync");
      return toWire({
        ...base,
        ...sleepValues(data as LogInput<"sleep">, meta?.preferences.timezone ?? "UTC"),
      }) as SyncLogRecords["sleep"];
    }
    case "exercise": {
      const input = data as LogInput<"exercise">;
      const sets = input.sets ?? [];
      const history =
        sets.length > 0
          ? (await db.exercise.toArray()).flatMap((log) => log.sets)
          : [];
      return toWire({
        ...base,
        ...exerciseValues(input, now),
        sets: setValues(sets, history).map((set) => ({ ...set, id: newId() })),
      }) as SyncLogRecords["exercise"];
    }
  }
}

/** Saves an entry on this device and queues it for the server. */
export async function saveEntry(
  db: DielDatabase,
  domain: SyncDomain,
  body: unknown
): Promise<{ log: { id: string }; prCount: number }> {
  const parsed = LOG_SCHEMAS[domain].safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Could not save entry");
  }

  const id = parsed.data.id ?? newId();
  const now = new Date();

  return db.transaction("rw", [db[domain], db.meta, db.outbox], async () => {
    const record = await buildRecord(db, domain, id, parsed.data, now);
    await db.table(domain).put(record);
    await db.outbox.put({
      id,
      domain,
      op: "upsert",
      editedAt: record.editedAt,
      data: { ...parsed.data, id },
      token: newId(),
      queuedAt: now.getTime(),
    });
    const sets = "sets" in record ? record.sets : [];
    return { log: { id }, prCount: sets.filter((set) => set.isPr).length };
  });
}

/** Removes an entry from this device and queues the deletion. */
export async function removeEntry(
  db: DielDatabase,
  domain: SyncDomain,
  id: string
): Promise<void> {
  await db.transaction("rw", [db[domain], db.outbox], async () => {
    const record: SyncLogRecords[SyncDomain] | undefined = await db
      .table(domain)
      .get(id);
    // Later than the version on screen, even when this device's clock is behind.
    const editedAt = new Date(
      Math.max(Date.now(), record ? Date.parse(record.editedAt) + 1 : 0)
    );
    await db.table(domain).delete(id);
    await db.outbox.put({
      id,
      domain,
      op: "delete",
      editedAt: editedAt.toISOString(),
      token: newId(),
      queuedAt: Date.now(),
    });
  });
}
