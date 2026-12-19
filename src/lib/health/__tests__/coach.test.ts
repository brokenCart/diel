import { describe, expect, it } from "vitest";
import { APP_CONFIG } from "@/lib/config";
import { buildAnalytics } from "@/lib/health/analytics";
import {
  buildCoachSnapshot,
  buildHealthCoachPrompts,
  buildMealEstimationSystemPrompt,
  sanitizeCoachText,
} from "@/lib/health/coach";

describe("AI coach pure helpers", () => {
  it("removes em dashes and en dashes from coach text", () => {
    expect(sanitizeCoachText("Sleep dipped — 6h 10m avg – below goal")).toBe(
      "Sleep dipped - 6h 10m avg - below goal"
    );
    expect(sanitizeCoachText("  Plain   text  ")).toBe("Plain text");
  });

  it("builds 7d vs prior 7d summaries and detects deterministic anomalies", () => {
    const analytics = buildAnalytics({
      range: "30d",
      endDateStr: "2026-12-18",
      tzOffsetMinutes: 0,
      preferences: { userId: "u1", ...APP_CONFIG.defaultGoals },
      water: [
        { loggedAt: "2026-12-10T10:00:00.000Z", effectiveMl: 2500 },
        { loggedAt: "2026-12-17T10:00:00.000Z", effectiveMl: 1000 },
        { loggedAt: "2026-12-18T10:00:00.000Z", effectiveMl: 2800 },
      ],
      food: [
        {
          loggedAt: "2026-12-14T12:00:00.000Z",
          calories: 1500,
          proteinG: 70,
          carbsG: 180,
          fatG: 50,
          fiberG: 20,
        },
        {
          loggedAt: "2026-12-18T12:00:00.000Z",
          calories: 2600,
          proteinG: 80,
          carbsG: 300,
          fatG: 90,
          fiberG: 25,
        },
      ],
      exercise: [
        {
          startedAt: "2026-12-12T08:00:00.000Z",
          durationMinutes: 40,
          caloriesBurned: 300,
          sets: [],
        },
        {
          startedAt: "2026-12-18T08:00:00.000Z",
          durationMinutes: 30,
          caloriesBurned: 220,
          sets: [],
        },
      ],
      sleep: [
        {
          sleepDate: "2026-12-17",
          durationMinutes: 300,
          isNap: false,
          qualityRating: 2,
        },
        {
          sleepDate: "2026-12-18",
          durationMinutes: 480,
          isNap: false,
          qualityRating: 4,
        },
      ],
    });

    const snapshot = buildCoachSnapshot(analytics);
    expect(snapshot.periodStart).toBe("2026-12-12");
    expect(snapshot.periodEnd).toBe("2026-12-18");
    expect(snapshot.previous7d.averages.waterMl).toBe(2500);
    expect(snapshot.current7d.averages.waterMl).toBe(1900);
    expect(snapshot.current7d.goalMetDays.sleep).toBe(1);
    expect(snapshot.anomalies.some((line) => line.includes("sleep goal"))).toBe(true);
    expect(snapshot.anomalies.some((line) => line.includes("water goal"))).toBe(true);
    expect(
      snapshot.anomalies.some((line) => line.includes("consecutive days without logged exercise"))
    ).toBe(true);
    expect(snapshot.anomalies.some((line) => line.includes("Calorie intake swung"))).toBe(true);
    expect(snapshot.anomalies.some((line) => line.includes("protein goal"))).toBe(true);

    const coachPrompts = buildHealthCoachPrompts(snapshot);
    expect(coachPrompts.system).toContain("Never use em dashes");
    expect(coachPrompts.user).toContain(snapshot.periodStart);

    // An unfinished day is not an anomaly.
    const partial = buildCoachSnapshot(analytics, "2026-12-17");
    expect(partial.inProgressDate).toBe("2026-12-17");
    expect(partial.anomalies.some((line) => line.includes("water goal"))).toBe(false);
    expect(buildHealthCoachPrompts(partial).user).toContain("2026-12-17 is still in progress");

    // The model receives values already in the user's units.
    const imperial = buildHealthCoachPrompts({ ...snapshot, unitSystem: "imperial" }).user;
    expect(imperial).toContain('"water":"fl oz"');
    expect(imperial).toContain('"averagesPerLoggedDay":{"water":64.2');
    expect(imperial).not.toContain("waterMl");

    // Correlation bucket averages convert to imperial units too.
    const imperialWithCorr = buildHealthCoachPrompts({
      ...snapshot,
      unitSystem: "imperial",
      correlations: [
        {
          id: "hydration_vs_exercise",
          title: "Hydration vs exercise",
          yMetric: "volume_ml",
          r: 0.7,
          strength: "strong",
          direction: "positive",
          sampleSize: 5,
          buckets: [
            { label: "Workout days", averageY: 2957.35, count: 3 },
            { label: "Rest days", averageY: 2000, count: 2 },
          ],
        },
      ],
    }).user;
    expect(imperialWithCorr).toContain('"averageY":100');
    expect(imperialWithCorr).toContain('"unit":"fl oz"');

    const mealPrompt = buildMealEstimationSystemPrompt();
    expect(mealPrompt).toContain("Never use em dashes");
  });
});
