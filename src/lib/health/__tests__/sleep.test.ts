import { describe, expect, it } from "vitest";
import {
  computeSleepDurationMinutes,
  getSleepAttributionDate,
} from "../sleep";

describe("sleep calculations", () => {
  it("computes overnight sleep duration across midnight", () => {
    const bed = new Date("2026-12-17T23:15:00.000Z");
    const wake = new Date("2026-12-18T07:05:00.000Z");
    expect(computeSleepDurationMinutes(bed, wake)).toBe(470);
  });

  it("returns 0 when wakeTime is before or equal to bedtime", () => {
    const bed = new Date("2026-12-18T08:00:00.000Z");
    const wake = new Date("2026-12-18T07:00:00.000Z");
    expect(computeSleepDurationMinutes(bed, wake)).toBe(0);
    expect(computeSleepDurationMinutes(bed, bed)).toBe(0);
  });

  it("attributes sleep to the local wake-up calendar date", () => {
    const wakeUtcLate = new Date("2026-12-18T22:30:00.000Z");
    expect(getSleepAttributionDate(wakeUtcLate, "UTC")).toBe("2026-12-18");
    // In Asia/Kolkata (+05:30), 22:30 UTC on Dec 18 is 04:00 AM on Dec 19
    expect(getSleepAttributionDate(wakeUtcLate, "Asia/Kolkata")).toBe("2026-12-19");
  });
});
