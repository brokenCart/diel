export const SLEEP_TAGS = [
  "caffeine",
  "late_meal",
  "screen_time",
  "stress",
  "workout",
  "alcohol",
  "meditation",
  "cool_room",
] as const;

export const SLEEP_TAG_LABELS: Record<string, string> = {
  caffeine: "Late Caffeine",
  late_meal: "Late Meal",
  screen_time: "Screen Time",
  stress: "High Stress",
  workout: "Workout",
  alcohol: "Alcohol",
  meditation: "Meditation",
  cool_room: "Cool Room",
};

export function computeSleepDurationMinutes(bedtime: Date, wakeTime: Date): number {
  const diffMs = wakeTime.getTime() - bedtime.getTime();
  if (Number.isNaN(diffMs) || diffMs <= 0) {
    return 0;
  }
  return Math.round(diffMs / 60000);
}

/**
 * Attributes a sleep session to the local calendar date of wakeTime (YYYY-MM-DD).
 * Accepts an explicit IANA timezone (defaults to UTC) or numeric offset fallback.
 */
export function getSleepAttributionDate(
  wakeTime: Date,
  timezone = "UTC"
): string {
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    return formatter.format(wakeTime);
  } catch {
    return wakeTime.toISOString().slice(0, 10);
  }
}
