import { BEVERAGE_TYPES, type BeverageType } from "@/lib/health/hydration";
import { EXERCISE_CATEGORIES, INTENSITY_LEVELS } from "@/lib/validators/exercise";
import { MEAL_TYPES, type MealType } from "@/lib/validators/food";
import { LOG_SCHEMAS } from "@/lib/validators/sync";
import { classifyActivity } from "./activities";
import { clampExternalId, hashText } from "./ids";
import { isNap } from "./sleep-sessions";
import { ImportFileError, type ImportRecord, type ParserOutput } from "./types";
import { convert, mealTypeAt, minutesBetween, parseInstant, roundOrNull } from "./values";

/** Column names in any case, with spaces or underscores. The first name is the documented one. */
const COLUMNS = {
  type: ["type", "domain", "kind"],
  start: ["start", "time", "timestamp", "date", "started_at", "logged_at", "bedtime"],
  end: ["end", "ended_at", "wake_time"],
  name: ["name", "title", "activity", "beverage"],
  id: ["id", "external_id"],
  amountMl: ["amount_ml", "ml"],
  amountOz: ["amount_oz", "oz", "fl_oz"],
  meal: ["meal", "meal_type"],
  calories: ["calories", "kcal"],
  protein: ["protein_g", "protein"],
  carbs: ["carbs_g", "carbs"],
  fat: ["fat_g", "fat"],
  fiber: ["fiber_g", "fiber"],
  duration: ["duration_min", "duration", "minutes"],
  distanceKm: ["distance_km", "km"],
  distanceMi: ["distance_mi", "miles"],
  intensity: ["intensity"],
  quality: ["quality"],
  nap: ["nap", "is_nap"],
  notes: ["notes", "note"],
} as const;

type Column = keyof typeof COLUMNS;

export const CSV_TEMPLATE = [
  "type,start,end,name,amount_ml,meal,calories,protein_g,carbs_g,fat_g,fiber_g,duration_min,distance_km,quality,notes",
  "water,2026-01-15 08:00,,water,500,,,,,,,,,,",
  "food,2026-01-15 12:30,,Chicken rice bowl,,lunch,620,45,70,16,6,,,,",
  "exercise,2026-01-15 18:00,,Running,,,310,,,,,32,5.2,,Easy pace",
  "sleep,2026-01-15 23:10,2026-01-16 07:05,,,,,,,,,,,4,",
  "",
].join("\n");

const MAX_ISSUES = 5;

function oneOf<T extends string>(options: readonly T[], value: string): T | null {
  const key = value.trim().toLowerCase();
  return (options as readonly string[]).includes(key) ? (key as T) : null;
}

class RowError extends Error {}

type Reader = (column: Column) => string;

function readNumber(read: Reader, column: Column): number | null {
  const text = read(column);
  if (text === "") return null;
  const value = Number(text);
  if (!Number.isFinite(value)) throw new RowError(`${COLUMNS[column][0]} is not a number`);
  return value;
}

function readTime(read: Reader, column: "start" | "end"): number | null {
  const text = read(column);
  if (text === "") return null;
  const time = parseInstant(text);
  if (Number.isNaN(time)) {
    throw new RowError(`${column} must look like 2026-01-15 08:00`);
  }
  return time;
}

function readRow(read: Reader, externalId: string, timezone: string): ImportRecord {
  const type = oneOf(["water", "food", "exercise", "sleep"], read("type"));
  if (!type) throw new RowError("type must be water, food, exercise, or sleep");
  const start = readTime(read, "start");
  if (start === null) throw new RowError("start is empty");
  const end = readTime(read, "end");
  const time = new Date(start).toISOString();
  const notes = read("notes") || null;

  switch (type) {
    case "water": {
      const ml =
        readNumber(read, "amountMl") ??
        convert("volume", readNumber(read, "amountOz"), "fl_oz_us");
      if (ml === null) throw new RowError("amount_ml is empty");
      const beverageType: BeverageType = read("name")
        ? (oneOf(BEVERAGE_TYPES, read("name")) ?? "other")
        : "water";
      return {
        domain: "water",
        externalId,
        data: { amountMl: Math.round(ml), beverageType, loggedAt: time, notes },
      };
    }
    case "food": {
      const mealType: MealType =
        oneOf(MEAL_TYPES, read("meal")) ?? mealTypeAt(start, timezone);
      return {
        domain: "food",
        externalId,
        data: {
          name: read("name") || "Meal",
          mealType,
          calories: Math.round(readNumber(read, "calories") ?? 0),
          proteinG: readNumber(read, "protein") ?? 0,
          carbsG: readNumber(read, "carbs") ?? 0,
          fatG: readNumber(read, "fat") ?? 0,
          fiberG: readNumber(read, "fiber") ?? 0,
          loggedAt: time,
          notes,
        },
      };
    }
    case "exercise": {
      const minutes =
        readNumber(read, "duration") ?? (end === null ? null : minutesBetween(start, end));
      if (minutes === null) throw new RowError("duration_min is empty");
      const name = read("name");
      const category = oneOf(EXERCISE_CATEGORIES, name);
      const activity = classifyActivity(name);
      return {
        domain: "exercise",
        externalId,
        data: {
          ...activity,
          ...(category ? { category } : {}),
          title: name || activity.title,
          durationMinutes: Math.round(minutes),
          intensity: oneOf(INTENSITY_LEVELS, read("intensity")) ?? "medium",
          caloriesBurned: roundOrNull(readNumber(read, "calories")),
          distanceMeters: roundOrNull(
            convert("distance", readNumber(read, "distanceKm"), "km") ??
              convert("distance", readNumber(read, "distanceMi"), "mi")
          ),
          startedAt: time,
          endedAt: end === null ? null : new Date(end).toISOString(),
          notes,
        },
      };
    }
    case "sleep": {
      const duration = readNumber(read, "duration");
      const wake = end ?? (duration === null ? null : start + duration * 60_000);
      if (wake === null) throw new RowError("end is empty");
      if (!Number.isFinite(wake) || Math.abs(wake) > 8.64e15) {
        throw new RowError("end is out of range");
      }
      const nap = read("nap").toLowerCase();
      return {
        domain: "sleep",
        externalId,
        data: {
          bedtime: time,
          wakeTime: new Date(wake).toISOString(),
          isNap: nap ? ["true", "yes", "1"].includes(nap) : isNap(start, wake, timezone),
          qualityRating: readNumber(read, "quality"),
          notes,
          timezone,
        },
      };
    }
  }
}

/** Reads the CSV layout described by `CSV_TEMPLATE`. */
export function parseDielCsv([header, ...rows]: string[][], timezone: string): ParserOutput {
  const names = header.map((name) => name.trim().toLowerCase().replace(/[\s-]+/g, "_"));
  if (names.includes("primary_value")) {
    throw new ImportFileError(
      "This is a Diel CSV export, a summary that leaves out details. It cannot be imported."
    );
  }
  const indexes = Object.fromEntries(
    Object.entries(COLUMNS).map(([column, aliases]) => [
      column,
      aliases.map((alias) => names.indexOf(alias)).find((index) => index !== -1) ?? -1,
    ])
  ) as Record<Column, number>;
  if (indexes.type === -1 || indexes.start === -1) {
    throw new ImportFileError(
      "This CSV needs type and start columns. Download the template to see the layout."
    );
  }

  const records: ImportRecord[] = [];
  const problems: string[] = [];
  rows.forEach((row, index) => {
    const read: Reader = (column) => row[indexes[column]]?.trim() ?? "";
    const externalId = read("id")
      ? clampExternalId(`id:${read("id")}`)
      : `row:${hashText(row.map((cell) => cell.trim()).join("\u001f"))}`;
    try {
      const record = readRow(read, externalId, timezone);
      const checked = LOG_SCHEMAS[record.domain].safeParse(record.data);
      if (!checked.success) {
        const [issue] = checked.error.issues;
        throw new RowError(`${issue.path.join(".")}: ${issue.message}`);
      }
      records.push(record);
    } catch (err) {
      if (!(err instanceof RowError)) throw err;
      problems.push(`Row ${index + 2}: ${err.message}`);
    }
  });

  const extra = problems.length - MAX_ISSUES;
  return {
    source: "csv",
    records,
    issues: [
      ...problems.slice(0, MAX_ISSUES),
      ...(extra > 0 ? [`${extra} more ${extra === 1 ? "row" : "rows"} with problems`] : []),
    ],
  };
}
