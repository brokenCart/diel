/** Helpers for `HH:mm` clock times, shown as 12-hour time like the rest of the app. */

export interface ClockParts {
  /** 0 to 11. Zero is shown as 12. */
  hour: number;
  minute: number;
  /** 0 for AM, 1 for PM. */
  period: number;
}

export function parseClock(time: string): ClockParts {
  const match = /^(\d{2}):(\d{2})/.exec(time);
  const hours = match ? Math.min(23, Number(match[1])) : 0;
  const minute = match ? Math.min(59, Number(match[2])) : 0;
  return { hour: hours % 12, minute, period: hours < 12 ? 0 : 1 };
}

export function toClock({ hour, minute, period }: ClockParts): string {
  const hours = hour + period * 12;
  return `${String(hours).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** `19:05` becomes `7:05 PM`. */
export function formatClock(time: string): string {
  const { hour, minute, period } = parseClock(time);
  return `${hour || 12}:${String(minute).padStart(2, "0")} ${period === 0 ? "AM" : "PM"}`;
}
