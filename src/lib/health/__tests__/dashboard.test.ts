import { describe, expect, it } from "vitest";
import { APP_CONFIG } from "@/lib/config";
import { buildDashboard, getDashboardHistoryStart } from "@/lib/health/dashboard";

describe("getDashboardHistoryStart", () => {
  it("covers the streak window and the selected week", () => {
    expect(getDashboardHistoryStart("2026-12-18", "2026-12-18")).toBe("2026-10-19");
    expect(getDashboardHistoryStart("2026-01-07", "2026-12-18")).toBe("2026-01-04");
  });
});

describe("buildDashboard", () => {
  const water = {
    id: "w1",
    amountMl: 2860,
    effectiveMl: 2860,
    beverageType: "water",
    loggedAt: "2026-12-17T20:00:00.000Z",
  };
  const run = {
    id: "e1",
    title: "Run",
    category: "cardio",
    intensity: "high",
    durationMinutes: 30,
    caloriesBurned: null,
    startedAt: "2026-12-17T19:00:00.000Z",
  };
  const build = <T extends string | Date>(convert: (iso: string) => T) => {
    const waterRow = { ...water, loggedAt: convert(water.loggedAt) };
    const exerciseRow = { ...run, startedAt: convert(run.startedAt) };
    return buildDashboard({
      dateStr: "2026-12-18",
      todayStr: "2026-12-18",
      tzOffsetMinutes: -330,
      preferences: APP_CONFIG.defaultGoals,
      presets: [],
      day: { water: [waterRow], food: [], exercise: [exerciseRow], sleep: [] },
      recent: { water: [waterRow], food: [], exercise: [exerciseRow], sleep: [] },
    });
  };

  it("applies local days, the exercise bonus, and streaks", () => {
    const { summary, streaks, week } = build((iso) => iso);
    expect(summary.water.effectiveGoalMl).toBe(2500 + 30 * 12);
    expect(streaks).toEqual({ water: 1, food: 0, exercise: 1, sleep: 0 });
    expect(week.find((day) => day.date === "2026-12-18")?.waterMl).toBe(2860);
    expect(summary.sleep.avgQuality).toBeNull();
  });

  it("gives the same numbers for database dates and stored strings", () => {
    const fromStrings = build((iso) => iso);
    const fromDates = build((iso) => new Date(iso));
    expect(JSON.parse(JSON.stringify(fromDates))).toEqual(
      JSON.parse(JSON.stringify(fromStrings))
    );
  });
});
