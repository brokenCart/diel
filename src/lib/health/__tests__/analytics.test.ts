import { describe, expect, it } from "vitest";
import {
  buildAnalytics,
  buildCrossDomainCorrelations,
  buildDateRange,
  computeDomainStats,
  computePearsonCorrelation,
  rangeToDays,
  type AnalyticsDayInput,
} from "@/lib/health/analytics";
import { APP_CONFIG } from "@/lib/config";

describe("analytics helpers", () => {
  it("builds inclusive chronological date ranges and maps range keys", () => {
    expect(rangeToDays("7d")).toBe(7);
    expect(rangeToDays("30d")).toBe(30);
    expect(rangeToDays("90d")).toBe(90);
    expect(buildDateRange("2026-12-18", 7)).toEqual([
      "2026-12-12",
      "2026-12-13",
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
    ]);
  });

  it("computes domain averages, goal hit rates, and trend deltas", () => {
    const stats = computeDomainStats([2000, 2000, 0, 2600, 3000], 2500);
    expect(stats.total).toBe(9600);
    expect(stats.loggedDays).toBe(4);
    expect(stats.totalDays).toBe(5);
    expect(stats.average).toBe(2400);
    expect(stats.overallAverage).toBe(1920);
    expect(stats.goalMetDays).toBe(2);
    expect(stats.goalHitRate).toBe(40);
    expect(stats.best).toBe(3000);
    expect(stats.trendDeltaPct).toBe(40);

    const empty = computeDomainStats([0, 0, 0, 0], 2500);
    expect(empty.loggedDays).toBe(0);
    expect(empty.average).toBe(0);
    expect(empty.trendDeltaPct).toBeNull();
  });

  it("computes Pearson correlation and handles edge cases", () => {
    expect(computePearsonCorrelation([{ x: 1, y: 2 }, { x: 2, y: 4 }])).toEqual({
      r: null,
      slope: null,
      intercept: null,
      strength: "none",
      direction: "neutral",
      sampleSize: 2,
    });

    const positive = computePearsonCorrelation([
      { x: 6, y: 30 },
      { x: 7, y: 45 },
      { x: 8, y: 60 },
      { x: 9, y: 75 },
    ]);
    expect(positive.r).toBe(1);
    expect(positive.slope).toBe(15);
    expect(positive.strength).toBe("strong");
    expect(positive.direction).toBe("positive");

    const zeroVariance = computePearsonCorrelation([
      { x: 5, y: 10 },
      { x: 5, y: 20 },
      { x: 5, y: 30 },
    ]);
    expect(zeroVariance.r).toBeNull();

    const negative = computePearsonCorrelation([
      { x: 2, y: 80 },
      { x: 4, y: 60 },
      { x: 6, y: 40 },
      { x: 8, y: 20 },
    ]);
    expect(negative.r).toBe(-1);
    expect(negative.strength).toBe("strong");
    expect(negative.direction).toBe("negative");
  });

  it("builds cross-domain correlations with volume or active-time fallback", () => {
    const days: AnalyticsDayInput[] = [
      {
        date: "2026-12-14",
        waterMl: 2800,
        waterGoalMl: 2860,
        calories: 2100,
        proteinG: 150,
        carbsG: 200,
        fatG: 65,
        fiberG: 25,
        exerciseMinutes: 30,
        caloriesBurned: 250,
        workoutCount: 1,
        workoutVolumeKg: 0,
        prCount: 0,
        sleepMinutes: 390,
        napMinutes: 0,
        sleepQuality: 3,
      },
      {
        date: "2026-12-15",
        waterMl: 3100,
        waterGoalMl: 3040,
        calories: 2200,
        proteinG: 160,
        carbsG: 210,
        fatG: 70,
        fiberG: 28,
        exerciseMinutes: 45,
        caloriesBurned: 380,
        workoutCount: 1,
        workoutVolumeKg: 0,
        prCount: 0,
        sleepMinutes: 480,
        napMinutes: 0,
        sleepQuality: 4,
      },
      {
        date: "2026-12-16",
        waterMl: 3300,
        waterGoalMl: 3220,
        calories: 2300,
        proteinG: 170,
        carbsG: 220,
        fatG: 72,
        fiberG: 30,
        exerciseMinutes: 60,
        caloriesBurned: 500,
        workoutCount: 1,
        workoutVolumeKg: 0,
        prCount: 0,
        sleepMinutes: 510,
        napMinutes: 0,
        sleepQuality: 5,
      },
      {
        date: "2026-12-17",
        waterMl: 2200,
        waterGoalMl: 2500,
        calories: 1900,
        proteinG: 130,
        carbsG: 180,
        fatG: 60,
        fiberG: 22,
        exerciseMinutes: 0,
        caloriesBurned: 0,
        workoutCount: 0,
        workoutVolumeKg: 0,
        prCount: 0,
        sleepMinutes: 450,
        napMinutes: 0,
        sleepQuality: 4,
      },
    ];

    const insights = buildCrossDomainCorrelations(days, {
      sleepGoalMinutes: 480,
      waterGoalMl: 2500,
      exerciseGoalMinutes: 30,
    });

    expect(insights).toHaveLength(3);
    expect(insights[0].id).toBe("sleep_vs_workout");
    expect(insights[0].yMetric).toBe("minutes");
    expect(insights[0].stats.r).toBeGreaterThan(0.9);
    expect(insights[0].buckets[0]).toMatchObject({
      label: "Met sleep goal",
      averageY: 52.5,
      count: 2,
    });
    expect(insights[2].id).toBe("hydration_vs_exercise");
    expect(insights[2].buckets[1]).toMatchObject({
      label: "Rest days",
      averageY: 2200,
      count: 1,
    });

    // When >= 3 paired days include workoutVolumeKg, correlations switch to volume_kg.
    const withVolume = days.map((d) =>
      d.exerciseMinutes > 0
        ? { ...d, workoutVolumeKg: d.exerciseMinutes * 40 }
        : d
    );
    const volumeInsights = buildCrossDomainCorrelations(withVolume, {
      sleepGoalMinutes: 480,
      waterGoalMl: 2500,
      exerciseGoalMinutes: 30,
    });
    expect(volumeInsights[0].yMetric).toBe("volume_kg");
    expect(volumeInsights[1].yMetric).toBe("volume_kg");
    expect(volumeInsights[0].buckets[0].averageY).toBe(2100);

    // Cardio-only 0 kg days are excluded when correlating sleep against lifted volume.
    const mixedDays: AnalyticsDayInput[] = [
      ...withVolume,
      {
        date: "2026-12-18",
        waterMl: 2800,
        waterGoalMl: 2860,
        calories: 2150,
        proteinG: 155,
        carbsG: 205,
        fatG: 68,
        fiberG: 26,
        exerciseMinutes: 40,
        caloriesBurned: 350,
        workoutCount: 1,
        workoutVolumeKg: 0,
        prCount: 0,
        sleepMinutes: 495,
        napMinutes: 0,
        sleepQuality: 5,
      },
    ];
    const mixedInsights = buildCrossDomainCorrelations(mixedDays, {
      sleepGoalMinutes: 480,
      waterGoalMl: 2500,
      exerciseGoalMinutes: 30,
    });
    expect(mixedInsights[0].yMetric).toBe("volume_kg");
    expect(mixedInsights[0].points).toHaveLength(3);
    expect(mixedInsights[1].yMetric).toBe("volume_kg");
    expect(mixedInsights[1].points).toHaveLength(3);
  });

  it("builds full analytics summaries including dynamic water goals and macros", () => {
    const result = buildAnalytics({
      range: "7d",
      endDateStr: "2026-12-18",
      tzOffsetMinutes: 0,
      preferences: { userId: "u1", ...APP_CONFIG.defaultGoals },
      water: [
        { loggedAt: "2026-12-17T10:00:00.000Z", effectiveMl: 2500 },
        { loggedAt: "2026-12-18T10:00:00.000Z", effectiveMl: 2800 },
      ],
      food: [
        {
          loggedAt: "2026-12-17T12:00:00.000Z",
          calories: 2000,
          proteinG: 140,
          carbsG: 200,
          fatG: 60,
          fiberG: 25,
        },
        {
          loggedAt: "2026-12-18T12:00:00.000Z",
          calories: 2200,
          proteinG: 160,
          carbsG: 220,
          fatG: 70,
          fiberG: 35,
        },
      ],
      exercise: [
        {
          startedAt: "2026-12-18T08:00:00.000Z",
          durationMinutes: 50,
          caloriesBurned: 400,
          sets: [
            { reps: 5, weightKg: 80, isWarmup: false, isPr: true },
            { reps: 5, weightKg: 40, isWarmup: true, isPr: false },
          ],
        },
      ],
      sleep: [
        {
          sleepDate: "2026-12-18",
          durationMinutes: 480,
          isNap: false,
          qualityRating: 5,
        },
        {
          sleepDate: "2026-12-18",
          durationMinutes: 30,
          isNap: true,
          qualityRating: 3,
        },
        // Imported nights are unrated and must not move the average.
        {
          sleepDate: "2026-12-17",
          durationMinutes: 480,
          isNap: false,
          qualityRating: null,
        },
      ],
    });

    expect(result.startDate).toBe("2026-12-12");
    expect(result.days).toHaveLength(7);
    // 2026-12-18 goal: 2500 + 50 * 12 = 3100, so 2800 does not meet dynamic goal; 2026-12-17 meets 2500.
    expect(result.summary.water.goalMetDays).toBe(1);
    expect(result.summary.food.avgProteinG).toBe(150);
    expect(result.summary.food.avgCarbsG).toBe(210);
    expect(result.summary.food.avgFatG).toBe(65);
    expect(result.summary.food.avgFiberG).toBe(30);
    expect(result.summary.exercise.totalWorkouts).toBe(1);
    expect(result.summary.exercise.totalVolumeKg).toBe(400);
    expect(result.summary.exercise.totalPrs).toBe(1);
    expect(result.summary.sleep.avgQuality).toBe(4);
    expect(result.summary.sleep.totalNapMinutes).toBe(30);
    expect(result.correlations).toHaveLength(3);
  });
});
