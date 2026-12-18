import { describe, expect, it } from "vitest";
import { invalidMessage, type CheckedField } from "@/lib/form-validation";
import { formatClock, parseClock, toClock } from "@/lib/health/clock";
import { listTimezones, searchTimezones } from "@/lib/health/timezones";

describe("clock times", () => {
  it("formats 12-hour time", () => {
    expect(formatClock("00:00")).toBe("12:00 AM");
    expect(formatClock("12:05")).toBe("12:05 PM");
    expect(formatClock("23:59")).toBe("11:59 PM");
  });

  it("round-trips every hour", () => {
    for (let hour = 0; hour < 24; hour++) {
      const time = `${String(hour).padStart(2, "0")}:37`;
      expect(toClock(parseClock(time))).toBe(time);
    }
  });
});

describe("timezones", () => {
  const zones = listTimezones(new Date("2026-12-18T00:00:00Z"), [
    "Asia/Calcutta",
    "Not/AZone",
  ]);

  it("lists each zone once under its current name", () => {
    expect(new Set(zones.map((zone) => zone.id)).size).toBe(zones.length);
    expect(zones.some((zone) => zone.id === "Asia/Calcutta")).toBe(false);
    expect(zones.some((zone) => zone.id === "Not/AZone")).toBe(false);
    expect(zones.find((zone) => zone.id === "Asia/Kolkata")).toEqual({
      id: "Asia/Kolkata",
      city: "Kolkata",
      region: "Asia",
      name: "India Standard Time",
      offset: "GMT+5:30",
    });
  });

  it("finds zones by city, country name, offset, and id", () => {
    const first = (query: string) => searchTimezones(zones, query)[0]?.id;
    expect(first("kolk")).toBe("Asia/Kolkata");
    expect(
      searchTimezones(zones, "india").slice(0, 3).map((zone) => zone.id)
    ).toContain("Asia/Kolkata");
    expect(first("new york")).toBe("America/New_York");
    expect(first("america/new_york")).toBe("America/New_York");
    expect(first("utc")).toBe("UTC");
    expect(searchTimezones(zones, "+5:30").map((zone) => zone.id)).toContain("Asia/Kolkata");
    expect(searchTimezones(zones, "nowhere")).toEqual([]);
  });
});

describe("validation messages", () => {
  const field = (
    validity: Partial<CheckedField["validity"]>,
    rest: Partial<CheckedField> = {}
  ): CheckedField => ({
    type: "text",
    min: "",
    max: "",
    minLength: -1,
    ...rest,
    validity: {
      badInput: false,
      patternMismatch: false,
      rangeOverflow: false,
      rangeUnderflow: false,
      stepMismatch: false,
      tooShort: false,
      typeMismatch: false,
      valueMissing: false,
      ...validity,
    },
  });

  it("names the field and the limit", () => {
    expect(invalidMessage("Name", field({ valueMissing: true }))).toBe("Name is required");
    expect(invalidMessage("Name", field({ patternMismatch: true }))).toBe("Name is required");
    expect(
      invalidMessage("Calories", field({ rangeOverflow: true }, { min: "0", max: "20000" }))
    ).toBe("Calories must be 0 to 20,000");
    expect(invalidMessage("Distance", field({ rangeUnderflow: true }, { min: "0" }))).toBe(
      "Distance must be at least 0"
    );
    expect(invalidMessage("Reps", field({ stepMismatch: true }))).toBe(
      "Reps must be a whole number"
    );
    expect(invalidMessage("Email", field({ typeMismatch: true }, { type: "email" }))).toBe(
      "Enter a valid email address"
    );
    expect(invalidMessage("Password", field({ tooShort: true }, { minLength: 8 }))).toBe(
      "Password must be at least 8 characters"
    );
  });
});
