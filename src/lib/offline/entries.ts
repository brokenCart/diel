import {
  exerciseValues,
  foodValues,
  setValues,
  sleepValues,
  waterValues,
} from "@/lib/health/log-values";
import type { SyncLogRecords } from "@/lib/sync-types";
import {
  LOG_SCHEMAS,
  PREFERENCES_SYNC_ID,
  SECONDARY_SCHEMAS,
  type LogInput,
  type SyncDomain,
} from "@/lib/validators/sync";
import { newId, type DielDatabase } from "./db";

/** Dates become ISO strings, as they would in a server response. */
function toWire<T>(value: T): unknown {
  return JSON.parse(JSON.stringify(value));
}

function nextEditedAt(previousIso?: string): Date {
  return new Date(
    Math.max(Date.now(), previousIso ? Date.parse(previousIso) + 1 : 0)
  );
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
          ? (await db.exercise.toArray())
              .filter((log) => log.id !== id)
              .flatMap((log) => log.sets)
          : [];
      return toWire({
        ...base,
        ...exerciseValues(input, now),
        sets: setValues(sets, history).map((set) => ({ ...set, id: newId() })),
      }) as SyncLogRecords["exercise"];
    }
  }
}

/** Saves a new or edited entry on this device and queues it for the server. */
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

  return db.transaction(
    "rw",
    [db[domain], db.favorites, db.meta, db.outbox],
    async () => {
      const existing = (await db.table(domain).get(id)) as
        | { editedAt?: string }
        | undefined;
      const editedAt = nextEditedAt(existing?.editedAt);
      const record = await buildRecord(db, domain, id, parsed.data, editedAt);
      await db.table(domain).put(record);

      let queuedData: Record<string, unknown> = { ...parsed.data, id };
      if (domain === "food" && !existing) {
        const foodData = parsed.data as LogInput<"food">;
        if (foodData.saveAsFavorite) {
          const favId = newId();
          const favIso = editedAt.toISOString();
          const favPayload = {
            id: favId,
            name: foodData.name,
            mealType: foodData.mealType,
            calories: foodData.calories,
            proteinG: foodData.proteinG,
            carbsG: foodData.carbsG,
            fatG: foodData.fatG,
            fiberG: foodData.fiberG,
            servingSize: foodData.servingSize ?? null,
            servingUnit: foodData.servingUnit ?? null,
          };
          await db.favorites.put({
            ...favPayload,
            createdAt: favIso,
            updatedAt: favIso,
          });
          await db.outbox.put({
            id: favId,
            domain: "favorites",
            op: "upsert",
            editedAt: favIso,
            data: favPayload,
            token: newId(),
            queuedAt: editedAt.getTime(),
          });
          queuedData = { ...queuedData, saveAsFavorite: false };
        }
      }

      await db.outbox.put({
        id,
        domain,
        op: "upsert",
        editedAt: record.editedAt,
        data: queuedData,
        token: newId(),
        queuedAt: editedAt.getTime(),
      });
      const sets = "sets" in record ? record.sets : [];
      return { log: { id }, prCount: sets.filter((set) => set.isPr).length };
    }
  );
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
    const editedAt = nextEditedAt(record?.editedAt);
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

export async function savePreset(db: DielDatabase, body: unknown): Promise<{ id: string }> {
  const parsed = SECONDARY_SCHEMAS.presets.safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Could not save preset");
  }
  const id = parsed.data.id ?? newId();
  return db.transaction("rw", [db.presets, db.outbox], async () => {
    const existing = await db.presets.get(id);
    const editedAt = nextEditedAt(existing?.updatedAt);
    const sortOrder =
      parsed.data.sortOrder ?? existing?.sortOrder ?? (await db.presets.count());
    const payload = {
      id,
      label: parsed.data.label,
      amountMl: parsed.data.amountMl,
      beverageType: parsed.data.beverageType,
      sortOrder,
    };
    await db.presets.put({ ...payload, updatedAt: editedAt.toISOString() });
    await db.outbox.put({
      id,
      domain: "presets",
      op: "upsert",
      editedAt: editedAt.toISOString(),
      data: payload,
      token: newId(),
      queuedAt: editedAt.getTime(),
    });
    return { id };
  });
}

export async function removePreset(db: DielDatabase, id: string): Promise<void> {
  await db.transaction("rw", [db.presets, db.outbox], async () => {
    const existing = await db.presets.get(id);
    const editedAt = nextEditedAt(existing?.updatedAt);
    await db.presets.delete(id);
    await db.outbox.put({
      id,
      domain: "presets",
      op: "delete",
      editedAt: editedAt.toISOString(),
      token: newId(),
      queuedAt: editedAt.getTime(),
    });
  });
}

export async function saveFavorite(db: DielDatabase, body: unknown): Promise<{ id: string }> {
  const parsed = SECONDARY_SCHEMAS.favorites.safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Could not save favorite");
  }
  const id = parsed.data.id ?? newId();
  return db.transaction("rw", [db.favorites, db.outbox], async () => {
    const existing = await db.favorites.get(id);
    const editedAt = nextEditedAt(existing?.updatedAt);
    const iso = editedAt.toISOString();
    const payload = {
      id,
      name: parsed.data.name,
      mealType: parsed.data.mealType,
      calories: parsed.data.calories,
      proteinG: parsed.data.proteinG,
      carbsG: parsed.data.carbsG,
      fatG: parsed.data.fatG,
      fiberG: parsed.data.fiberG,
      servingSize: parsed.data.servingSize ?? null,
      servingUnit: parsed.data.servingUnit ?? null,
    };
    await db.favorites.put({
      ...payload,
      createdAt: existing?.createdAt ?? iso,
      updatedAt: iso,
    });
    await db.outbox.put({
      id,
      domain: "favorites",
      op: "upsert",
      editedAt: iso,
      data: payload,
      token: newId(),
      queuedAt: editedAt.getTime(),
    });
    return { id };
  });
}

export async function removeFavorite(db: DielDatabase, id: string): Promise<void> {
  await db.transaction("rw", [db.favorites, db.outbox], async () => {
    const existing = await db.favorites.get(id);
    const editedAt = nextEditedAt(existing?.updatedAt);
    await db.favorites.delete(id);
    await db.outbox.put({
      id,
      domain: "favorites",
      op: "delete",
      editedAt: editedAt.toISOString(),
      token: newId(),
      queuedAt: editedAt.getTime(),
    });
  });
}

export async function saveTemplate(
  db: DielDatabase,
  body: unknown,
  id?: string
): Promise<{ id: string }> {
  const parsed = SECONDARY_SCHEMAS.templates.safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Could not save template");
  }
  const templateId = id ?? parsed.data.id ?? newId();
  return db.transaction("rw", [db.templates, db.outbox], async () => {
    const existing = await db.templates.get(templateId);
    const editedAt = nextEditedAt(existing?.updatedAt);
    const iso = editedAt.toISOString();
    const exercises = parsed.data.exercises.map((ex, index) => ({
      exerciseName: ex.exerciseName,
      targetSets: ex.targetSets,
      targetReps: ex.targetReps,
      targetWeightKg: ex.targetWeightKg ?? null,
      restSeconds: ex.restSeconds ?? 90,
      sortOrder: ex.sortOrder ?? index,
    }));
    const payload = {
      id: templateId,
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      category: parsed.data.category,
      exercises,
    };
    await db.templates.put({
      id: templateId,
      name: payload.name,
      description: payload.description,
      category: payload.category,
      exercises: exercises.map((ex) => ({
        ...ex,
        id: newId(),
        templateId,
      })),
      updatedAt: iso,
    });
    await db.outbox.put({
      id: templateId,
      domain: "templates",
      op: "upsert",
      editedAt: iso,
      data: payload,
      token: newId(),
      queuedAt: editedAt.getTime(),
    });
    return { id: templateId };
  });
}

export async function removeTemplate(db: DielDatabase, id: string): Promise<void> {
  await db.transaction("rw", [db.templates, db.outbox], async () => {
    const existing = await db.templates.get(id);
    const editedAt = nextEditedAt(existing?.updatedAt);
    await db.templates.delete(id);
    await db.outbox.put({
      id,
      domain: "templates",
      op: "delete",
      editedAt: editedAt.toISOString(),
      token: newId(),
      queuedAt: editedAt.getTime(),
    });
  });
}

export async function savePreferences(
  db: DielDatabase,
  patch: unknown
): Promise<void> {
  const parsed = SECONDARY_SCHEMAS.preferences.safeParse(patch);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Could not save settings");
  }
  await db.transaction("rw", [db.meta, db.outbox], async () => {
    const meta = await db.meta.get("sync");
    if (!meta) throw new Error("Settings are not ready yet");

    const now = new Date();
    const existingOutbox = await db.outbox.get(PREFERENCES_SYNC_ID);
    const existingPatch =
      existingOutbox && existingOutbox.data && typeof existingOutbox.data === "object"
        ? (existingOutbox.data as Record<string, unknown>)
        : {};
    const mergedPatch = { ...existingPatch, ...parsed.data };

    await db.meta.put({
      ...meta,
      preferences: {
        ...meta.preferences,
        ...parsed.data,
      },
    });
    await db.outbox.put({
      id: PREFERENCES_SYNC_ID,
      domain: "preferences",
      op: "upsert",
      editedAt: now.toISOString(),
      data: mergedPatch,
      token: newId(),
      queuedAt: now.getTime(),
    });
  });
}
