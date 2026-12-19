const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateStr(value: string): boolean {
  if (!DATE_REGEX.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export const MIN_TZ_OFFSET_MINUTES = -840;
export const MAX_TZ_OFFSET_MINUTES = 840;

export function clampTzOffset(tzOffsetMinutes: number): number {
  if (!Number.isFinite(tzOffsetMinutes)) return 0;
  return Math.max(
    MIN_TZ_OFFSET_MINUTES,
    Math.min(MAX_TZ_OFFSET_MINUTES, Math.trunc(tzOffsetMinutes))
  );
}

export function getTodayDateStr(tzOffsetMinutes = 0): string {
  const safeOffset = clampTzOffset(tzOffsetMinutes);
  const now = new Date(Date.now() - safeOffset * 60000);
  return now.toISOString().slice(0, 10);
}

export function addDays(dateStr: string, delta: number): string {
  const base = new Date(`${dateStr}T00:00:00.000Z`);
  base.setUTCDate(base.getUTCDate() + delta);
  return base.toISOString().slice(0, 10);
}

/**
 * Returns [startUtc, endUtc) for a local calendar date `YYYY-MM-DD`, where
 * `tzOffsetMinutes` matches JS `Date.prototype.getTimezoneOffset()`
 * (e.g., UTC+5:30 => -330, UTC-5 => +300).
 */
export function getUtcDayBounds(
  dateStr: string,
  tzOffsetMinutes = 0
): { start: Date; end: Date } {
  const safeOffset = clampTzOffset(tzOffsetMinutes);
  const midnightUtcMs = Date.parse(`${dateStr}T00:00:00.000Z`);
  const startMs = midnightUtcMs + safeOffset * 60000;
  const endMs = startMs + 24 * 60 * 60 * 1000;
  return {
    start: new Date(startMs),
    end: new Date(endMs),
  };
}

export function getLocalDateStrFromTimestamp(
  timestamp: Date,
  tzOffsetMinutes = 0
): string {
  const safeOffset = clampTzOffset(tzOffsetMinutes);
  const shifted = new Date(timestamp.getTime() - safeOffset * 60000);
  return shifted.toISOString().slice(0, 10);
}

export function formatReadableDate(dateStr: string): string {
  const date = new Date(`${dateStr}T12:00:00.000Z`);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** The seven dates, Sunday to Saturday, of the week containing `dateStr`. */
export function getWeekDates(dateStr: string): string[] {
  const weekday = new Date(`${dateStr}T00:00:00.000Z`).getUTCDay();
  const sunday = addDays(dateStr, -weekday);
  return Array.from({ length: 7 }, (_, i) => addDays(sunday, i));
}

/** "Today", "Yesterday", "Tomorrow", otherwise "Sat, Dec 12". */
export function formatRelativeDay(dateStr: string, todayStr: string): string {
  if (dateStr === todayStr) return "Today";
  if (dateStr === addDays(todayStr, -1)) return "Yesterday";
  if (dateStr === addDays(todayStr, 1)) return "Tomorrow";
  return formatReadableDate(dateStr);
}

/** Moves by whole months and keeps the day, or the last day of a shorter month. */
export function addMonths(dateStr: string, delta: number): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month + delta, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + delta, Math.min(day, lastDay)))
    .toISOString()
    .slice(0, 10);
}

/** Six Sunday-first weeks for the month of `dateStr`. Days outside it are null. */
export function getMonthWeeks(dateStr: string): (string | null)[][] {
  const month = dateStr.slice(0, 7);
  const start = getWeekDates(`${month}-01`)[0];
  return Array.from({ length: 6 }, (_, week) =>
    getWeekDates(addDays(start, week * 7)).map((date) =>
      date.startsWith(month) ? date : null
    )
  );
}

/** Local `YYYY-MM-DDTHH:mm` for pre-filling `DateTimeRow` pickers. */
export function toLocalDateTimeInput(input: string | Date): string {
  const d = input instanceof Date ? input : new Date(input);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}
