import { describe, expect, it } from "vitest";
import { computeDailyStreak } from "../streaks";

describe("computeDailyStreak", () => {
  it("returns 0 for empty input", () => {
    expect(computeDailyStreak([], "2026-12-18")).toBe(0);
  });

  it("counts consecutive days ending today", () => {
    expect(
      computeDailyStreak(
        ["2026-12-16", "2026-12-18", "2026-12-17", "2026-12-18"],
        "2026-12-18"
      )
    ).toBe(3);
  });

  it("counts consecutive days ending yesterday when today is incomplete", () => {
    expect(
      computeDailyStreak(["2026-12-15", "2026-12-16", "2026-12-17"], "2026-12-18")
    ).toBe(3);
  });

  it("returns 0 when neither today nor yesterday was completed", () => {
    expect(
      computeDailyStreak(["2026-12-14", "2026-12-15"], "2026-12-18")
    ).toBe(0);
  });

  it("stops counting at the first gap", () => {
    expect(
      computeDailyStreak(
        ["2026-12-14", "2026-12-16", "2026-12-17", "2026-12-18"],
        "2026-12-18"
      )
    ).toBe(3);
  });
});
