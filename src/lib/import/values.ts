import type { MealType } from "@/lib/validators/food";

/** Numbers and times as the supported file formats write them. */

const KCAL_PER_KJ = 0.239006;

const TO_ML: Record<string, number> = {
  ml: 1,
  cl: 10,
  dl: 100,
  l: 1000,
  fl_oz_us: 29.5735,
  fl_oz_imp: 28.4131,
  cup_us: 236.588,
  cup_imp: 284.131,
  pt_us: 473.176,
  pt_imp: 568.261,
};

const TO_METERS: Record<string, number> = {
  m: 1,
  km: 1000,
  mi: 1609.344,
  yd: 0.9144,
  ft: 0.3048,
};

const TO_MINUTES: Record<string, number> = { s: 1 / 60, sec: 1 / 60, min: 1, hr: 60, h: 60 };

const TO_KCAL: Record<string, number> = { kcal: 1, cal: 1, kj: KCAL_PER_KJ, j: KCAL_PER_KJ / 1000 };

const TO_GRAMS: Record<string, number> = { g: 1, mg: 0.001, kg: 1000, oz: 28.3495 };

const UNITS = {
  volume: TO_ML,
  distance: TO_METERS,
  duration: TO_MINUTES,
  energy: TO_KCAL,
  mass: TO_GRAMS,
};

/** Converts to canonical units. Null when the value or its unit is not understood. */
export function convert(
  kind: keyof typeof UNITS,
  value: string | number | null | undefined,
  unit: string | undefined
): number | null {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  const factor = UNITS[kind][(unit ?? "").trim().toLowerCase()];
  return factor === undefined || !Number.isFinite(number) ? null : number * factor;
}

/** Adds an amount to a total that stays null until something is known. */
export function plus(total: number | null, amount: number | null): number | null {
  return amount === null ? total : (total ?? 0) + amount;
}

export function roundOrNull(value: number | null, digits = 0): number | null {
  if (value === null) return null;
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

const MAX_EPOCH_MS = 8.64e15;

/** Milliseconds for an ISO time or Apple's "2026-12-10 07:30:00 +0530". NaN when invalid. */
export function parseInstant(value: unknown): number {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return NaN;
    const ms = value >= 1e9 && value < 1e11 ? value * 1000 : value;
    return Math.abs(ms) <= MAX_EPOCH_MS ? ms : NaN;
  }
  if (typeof value !== "string") return NaN;
  const match =
    /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)\s*(Z|[+-]\d{2}:?\d{2})?$/i.exec(
      value.trim()
    );
  if (!match) return NaN;
  const zone = match[3]?.toUpperCase().replace(/^([+-]\d{2})(\d{2})$/, "$1:$2") ?? "";
  // Without a zone this is local time.
  const ms = Date.parse(`${match[1]}T${match[2]}${zone}`);
  return Number.isFinite(ms) && Math.abs(ms) <= MAX_EPOCH_MS ? ms : NaN;
}

export const MINUTE_MS = 60_000;

/** Whole minutes between two times, rounded to the nearest. */
export function minutesBetween(start: number, end: number): number {
  return Math.round((end - start) / MINUTE_MS);
}

const hourFormats = new Map<string, Intl.DateTimeFormat>();

/** Hour of the day, 0 to 23, in an IANA timezone. */
export function hourIn(timezone: string, time: number): number {
  let format = hourFormats.get(timezone);
  if (!format) {
    try {
      format = new Intl.DateTimeFormat("en-US", {
        timeZone: timezone,
        hour: "numeric",
        hourCycle: "h23",
      });
    } catch {
      format = new Intl.DateTimeFormat("en-US", {
        timeZone: "UTC",
        hour: "numeric",
        hourCycle: "h23",
      });
    }
    hourFormats.set(timezone, format);
  }
  return Number(format.format(time));
}

/** Guesses the meal from the time of day, like the meal form does. */
export function mealTypeAt(time: number, timezone: string): MealType {
  const hour = hourIn(timezone, time);
  if (hour >= 4 && hour < 11) return "breakfast";
  if (hour >= 11 && hour < 15) return "lunch";
  if (hour >= 18 && hour < 22) return "dinner";
  return "snack";
}
