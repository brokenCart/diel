import { z } from "zod";
import { classifyActivity } from "./activities";
import { clampExternalId, hashText } from "./ids";
import { isNap, sessionToRecord, type SleepSegment, type SleepStage } from "./sleep-sessions";
import type { ImportRecord, ParserOutput } from "./types";
import { mealTypeAt, minutesBetween, parseInstant, roundOrNull } from "./values";

/*
 * Health Connect has no JSON export of its own. This reads the record shapes of the Health
 * Connect API, which exporter apps write either as one list with a type on each record or
 * as one list per type.
 */

const EXERCISE_TYPES: Record<number, string> = {
  2: "badminton",
  4: "baseball",
  5: "basketball",
  8: "cycling",
  9: "stationary cycling",
  10: "boot camp",
  11: "boxing",
  13: "calisthenics",
  14: "cricket",
  16: "dancing",
  25: "elliptical",
  26: "exercise class",
  27: "fencing",
  28: "american football",
  29: "australian football",
  31: "frisbee",
  32: "golf",
  33: "guided breathing",
  34: "gymnastics",
  35: "handball",
  36: "high intensity interval training",
  37: "hiking",
  38: "ice hockey",
  39: "ice skating",
  44: "martial arts",
  46: "paddling",
  47: "paragliding",
  48: "pilates",
  50: "racquetball",
  51: "rock climbing",
  52: "roller hockey",
  53: "rowing",
  54: "rowing machine",
  55: "rugby",
  56: "running",
  57: "treadmill running",
  58: "sailing",
  59: "scuba diving",
  60: "skating",
  61: "skiing",
  62: "snowboarding",
  63: "snowshoeing",
  64: "soccer",
  65: "softball",
  66: "squash",
  68: "stair climbing",
  69: "stair climbing machine",
  70: "strength training",
  71: "stretching",
  72: "surfing",
  73: "open water swimming",
  74: "pool swimming",
  75: "table tennis",
  76: "tennis",
  78: "volleyball",
  79: "walking",
  80: "water polo",
  81: "weightlifting",
  82: "wheelchair",
  83: "yoga",
};

const STAGES: Record<number, SleepStage> = {
  1: "awake",
  2: "asleep",
  3: "awake",
  4: "light",
  5: "deep",
  6: "rem",
  7: "awake",
};

const MEAL_TYPES = { 1: "breakfast", 2: "lunch", 3: "dinner", 4: "snack" } as const;

const measure = z.record(z.unknown()).nullish();

const recordSchema = z
  .object({
    startTime: z.union([z.string(), z.number()]),
    endTime: z.union([z.string(), z.number()]).nullish(),
    title: z.string().nullish(),
    name: z.string().nullish(),
    notes: z.string().nullish(),
    exerciseType: z.union([z.number(), z.string()]).nullish(),
    mealType: z.number().nullish(),
    stages: z
      .array(
        z.object({
          startTime: z.union([z.string(), z.number()]),
          endTime: z.union([z.string(), z.number()]),
          stage: z.number(),
        })
      )
      .nullish(),
    volume: measure,
    energy: measure,
    protein: measure,
    totalCarbohydrate: measure,
    totalFat: measure,
    dietaryFiber: measure,
    metadata: z.object({ id: z.string().nullish() }).nullish(),
  })
  .passthrough();

type HealthConnectRecord = z.output<typeof recordSchema>;

/** Reads `{ inLiters: 0.5 }` style measures, trying each key with its factor. */
function readMeasure(
  value: Record<string, unknown> | null | undefined,
  keys: Record<string, number>
): number | null {
  for (const [key, factor] of Object.entries(keys)) {
    const amount = value?.[key];
    if (typeof amount === "number" && Number.isFinite(amount)) return amount * factor;
  }
  return null;
}

const GRAMS = { inGrams: 1, inMilligrams: 0.001, inKilograms: 1000 };

const KINDS = {
  hydration: "water",
  nutrition: "food",
  exercisesession: "exercise",
  sleepsession: "sleep",
} as const;

function kindOf(name: unknown): keyof typeof KINDS | null {
  if (typeof name !== "string") return null;
  const key = name.split(".").pop()!.replace(/Record$/i, "").toLowerCase();
  return key in KINDS ? (key as keyof typeof KINDS) : null;
}

/** Every supported record in the document, with its kind. */
function collect(document: unknown): { kind: keyof typeof KINDS; value: unknown }[] {
  if (Array.isArray(document)) {
    return document.flatMap((value) => {
      const kind = kindOf(value?.recordType ?? value?.type ?? value?.dataType);
      return kind ? [{ kind, value }] : [];
    });
  }
  if (!document || typeof document !== "object") return [];
  return Object.entries(document).flatMap(([key, value]) => {
    const kind = kindOf(key);
    if (kind) return Array.isArray(value) ? value.map((item) => ({ kind, value: item })) : [];
    return key === "records" || key === "data" ? collect(value) : [];
  });
}

function toRecord(
  kind: keyof typeof KINDS,
  record: HealthConnectRecord,
  timezone: string
): ImportRecord | null {
  const start = parseInstant(record.startTime);
  if (Number.isNaN(start)) return null;
  const end =
    record.endTime !== null && record.endTime !== undefined
      ? parseInstant(record.endTime)
      : NaN;
  const time = new Date(start).toISOString();
  const externalId = clampExternalId(
    `${KINDS[kind]}:${record.metadata?.id || hashText(JSON.stringify(record))}`
  );

  if (kind === "hydration") {
    const ml = readMeasure(record.volume, {
      inMilliliters: 1,
      inLiters: 1000,
      inFluidOuncesUs: 29.5735,
    });
    if (ml === null) return null;
    return { domain: "water", externalId, data: { amountMl: Math.round(ml), loggedAt: time } };
  }

  if (kind === "nutrition") {
    const kcal = readMeasure(record.energy, {
      inKilocalories: 1,
      inCalories: 0.001,
      inKilojoules: 0.239006,
    });
    const grams = (value: HealthConnectRecord["protein"]) =>
      roundOrNull(readMeasure(value, GRAMS), 1) ?? 0;
    return {
      domain: "food",
      externalId,
      data: {
        name: record.name?.trim().slice(0, 120) || "Meal",
        mealType:
          MEAL_TYPES[record.mealType as keyof typeof MEAL_TYPES] ?? mealTypeAt(start, timezone),
        calories: Math.round(kcal ?? 0),
        proteinG: grams(record.protein),
        carbsG: grams(record.totalCarbohydrate),
        fatG: grams(record.totalFat),
        fiberG: grams(record.dietaryFiber),
        loggedAt: time,
      },
    };
  }

  if (Number.isNaN(end) || end <= start) return null;

  if (kind === "exercisesession") {
    const type = record.exerciseType;
    const activity = classifyActivity(
      typeof type === "string"
        ? type.replace(/^EXERCISE_TYPE_/, "")
        : (EXERCISE_TYPES[type ?? 0] ?? "Workout")
    );
    return {
      domain: "exercise",
      externalId,
      data: {
        ...activity,
        title: record.title?.trim().slice(0, 120) || activity.title,
        durationMinutes: minutesBetween(start, end),
        startedAt: time,
        endedAt: new Date(end).toISOString(),
        notes: record.notes?.trim().slice(0, 1000) || null,
      },
    };
  }

  const segments: SleepSegment[] = (record.stages ?? []).flatMap((item) => {
    const stage = STAGES[item.stage];
    const s = parseInstant(item.startTime);
    const e = parseInstant(item.endTime);
    return stage && Number.isFinite(s) && Number.isFinite(e) && e > s
      ? [{ source: "", start: s, end: e, stage }]
      : [];
  });
  const asleep = segments.filter((s) => s.stage !== "awake");
  const session = sessionToRecord(
    {
      start,
      end,
      segments,
      firstAsleep: asleep.length > 0 ? Math.min(...asleep.map((s) => s.start)) : null,
      hasStages: asleep.some((s) => s.stage !== "asleep"),
    },
    timezone
  );
  if (session.domain !== "sleep") return null;
  return {
    ...session,
    externalId,
    data: {
      ...session.data,
      isNap: isNap(start, end, timezone),
      notes: record.notes?.trim().slice(0, 1000) || null,
    },
  };
}

export function parseHealthConnect(text: string, timezone: string): ParserOutput | null {
  let document: unknown;
  try {
    document = JSON.parse(text);
  } catch {
    return null;
  }
  const found = collect(document);
  if (found.length === 0) return null;

  const records: ImportRecord[] = [];
  let unreadable = 0;
  for (const { kind, value } of found) {
    const parsed = recordSchema.safeParse(value);
    const record = parsed.success ? toRecord(kind, parsed.data, timezone) : null;
    if (record) records.push(record);
    else unreadable += 1;
  }
  return {
    source: "health_connect",
    records,
    issues:
      unreadable > 0
        ? [`${unreadable} ${unreadable === 1 ? "record is" : "records are"} missing a time or amount`]
        : [],
  };
}
