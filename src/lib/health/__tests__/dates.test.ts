import { describe, expect, it } from "vitest";
import { formatRelativeDay, getWeekDates } from "../dates";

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
