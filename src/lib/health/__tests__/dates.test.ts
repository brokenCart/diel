import { describe, expect, it, vi } from "vitest";
import {
  addMonths,
  clampTzOffset,
  formatRelativeDay,
  getLocalDateStrFromTimestamp,
  getMonthWeeks,
  getTodayDateStr,
  getUtcDayBounds,
  getWeekDates,
  toLocalDateTimeInput,
} from "../dates";

describe("week and relative day helpers", () => {
  it("returns Sunday to Saturday around a date", () => {
    expect(getWeekDates("2026-12-18")).toEqual([
      "2026-12-13",
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
      "2026-12-19",
    ]);
  });

  it("keeps a Sunday as the first day and crosses year boundaries", () => {
    expect(getWeekDates("2026-12-13")[0]).toBe("2026-12-13");
    expect(getWeekDates("2027-01-01")[0]).toBe("2026-12-27");
  });

  it("names nearby days", () => {
    expect(formatRelativeDay("2026-12-18", "2026-12-18")).toBe("Today");
    expect(formatRelativeDay("2026-12-17", "2026-12-18")).toBe("Yesterday");
    expect(formatRelativeDay("2026-12-19", "2026-12-18")).toBe("Tomorrow");
    expect(formatRelativeDay("2026-12-12", "2026-12-18")).toBe("Sat, Dec 12");
  });
});

describe("month helpers", () => {
  it("moves by months and clamps to shorter ones", () => {
    expect(addMonths("2026-12-18", 1)).toBe("2027-01-18");
    expect(addMonths("2026-01-18", -1)).toBe("2025-12-18");
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2028-02-29", -12)).toBe("2027-02-28");
  });

  it("lays a month out in six Sunday-first weeks", () => {
    const weeks = getMonthWeeks("2026-12-18");
    expect(weeks).toHaveLength(6);
    expect(weeks[0]).toEqual([
      null,
      null,
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
    ]);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
  });

  it("starts in the first cell when the 1st is a Sunday", () => {
    expect(getMonthWeeks("2026-02-10")[0][0]).toBe("2026-02-01");
  });
});

describe("toLocalDateTimeInput", () => {
  it("formats local YYYY-MM-DDTHH:mm with zero-padding", () => {
    const local = new Date(2026, 0, 5, 7, 9);
    expect(toLocalDateTimeInput(local)).toBe("2026-01-05T07:09");
    expect(toLocalDateTimeInput(local.toISOString())).toBe("2026-01-05T07:09");
  });
});

describe("timezone offset clamping", () => {
  it("clamps extreme or invalid offsets to valid bounds", () => {
    expect(clampTzOffset(1e15)).toBe(840);
    expect(clampTzOffset(-1e15)).toBe(-840);
    expect(clampTzOffset(Number.NaN)).toBe(0);
    expect(clampTzOffset(-330)).toBe(-330);

    vi.useFakeTimers();
    try {
      const now = new Date("2026-12-18T12:00:00.000Z");
      vi.setSystemTime(now);
      expect(getTodayDateStr(1e15)).toBe(getTodayDateStr(840));
      expect(getTodayDateStr(-1e15)).toBe(getTodayDateStr(-840));
      expect(getLocalDateStrFromTimestamp(now, Number.NaN)).toBe("2026-12-18");
      expect(getUtcDayBounds("2026-12-18", 1e15)).toEqual(getUtcDayBounds("2026-12-18", 840));
    } finally {
      vi.useRealTimers();
    }
  });
});
