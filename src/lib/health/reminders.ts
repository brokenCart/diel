import { addDays } from "./dates";

export const REMINDER_SLOTS = [
  "water",
  "breakfast",
  "lunch",
  "dinner",
  "workout",
  "bedtime",
] as const;

export type ReminderSlot = (typeof REMINDER_SLOTS)[number];

export interface ReminderTiming {
  timeOfDay: string | null;
  intervalMinutes: number | null;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
}

interface ReminderSlotDefinition {
  label: string;
  domain: "water" | "food" | "exercise" | "sleep";
  defaults: ReminderTiming;
}

function daily(timeOfDay: string): ReminderTiming {
  return {
    timeOfDay,
    intervalMinutes: null,
    quietHoursStart: null,
    quietHoursEnd: null,
  };
}

export const REMINDERS: Record<ReminderSlot, ReminderSlotDefinition> = {
  water: {
    label: "Water",
    domain: "water",
    defaults: {
      timeOfDay: null,
      intervalMinutes: 120,
      quietHoursStart: "21:00",
      quietHoursEnd: "08:00",
    },
  },
  breakfast: { label: "Breakfast", domain: "food", defaults: daily("08:30") },
  lunch: { label: "Lunch", domain: "food", defaults: daily("12:30") },
  dinner: { label: "Dinner", domain: "food", defaults: daily("19:00") },
  workout: { label: "Workout", domain: "exercise", defaults: daily("17:30") },
  bedtime: { label: "Bedtime", domain: "sleep", defaults: daily("22:30") },
};

/** A reminder later than this is skipped. Also the longest safe gap between checks. */
export const REMINDER_GRACE_MINUTES = 15;

const DAY_MINUTES = 1440;

export interface LocalClock {
  date: string;
  minutes: number;
  /** Matches JS `getTimezoneOffset()`: UTC+5:30 is -330. */
  tzOffsetMinutes: number;
}

export function isValidTimezone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

export function getLocalClock(now: Date, timezone: string): LocalClock {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: isValidTimezone(timezone) ? timezone : "UTC",
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .formatToParts(now)
      .map((part) => [part.type, part.value])
  );
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  const localMs = Date.parse(`${date}T${parts.hour}:${parts.minute}:00.000Z`);
  return {
    date,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
    tzOffsetMinutes: Math.round(
      (Math.floor(now.getTime() / 60000) * 60000 - localMs) / 60000
    ),
  };
}

function parseTime(value: string): number {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

/** Minutes from `from` forward to `to` on a 24-hour clock. */
function minutesBetween(from: number, to: number): number {
  return (to - from + DAY_MINUTES) % DAY_MINUTES;
}

export interface ReminderOccurrence {
  /** Identifies one occurrence, so it is sent at most once. */
  key: string;
  minutesLate: number;
}

/**
 * The most recent time this reminder was due. Repeating reminders count from
 * the end of quiet hours: every 2 hours with quiet hours until 08:00 gives
 * 10:00, 12:00, and so on until quiet hours start.
 */
export function getLatestOccurrence(
  timing: ReminderTiming,
  clock: LocalClock
): ReminderOccurrence | null {
  const { intervalMinutes } = timing;
  const anchor = parseTime(
    (intervalMinutes ? timing.quietHoursEnd : timing.timeOfDay) ?? "00:00"
  );
  const elapsed = minutesBetween(anchor, clock.minutes);
  // Past midnight, an evening reminder still belongs to the day before.
  const day = clock.minutes >= anchor ? clock.date : addDays(clock.date, -1);

  if (!intervalMinutes) {
    return timing.timeOfDay ? { key: day, minutesLate: elapsed } : null;
  }

  const quietStart = parseTime(timing.quietHoursStart ?? "00:00");
  const activeMinutes = minutesBetween(anchor, quietStart) || DAY_MINUTES;
  const index = Math.floor(elapsed / intervalMinutes);
  if (index < 1 || elapsed >= activeMinutes) return null;
  return { key: `${day}#${index}`, minutesLate: elapsed % intervalMinutes };
}

/** The occurrence to send now, or null when none is due or it was handled. */
export function getDueOccurrence(
  timing: ReminderTiming,
  clock: LocalClock,
  lastOccurrence: string | null
): string | null {
  const latest = getLatestOccurrence(timing, clock);
  if (!latest || latest.minutesLate > REMINDER_GRACE_MINUTES) return null;
  return latest.key === lastOccurrence ? null : latest.key;
}
