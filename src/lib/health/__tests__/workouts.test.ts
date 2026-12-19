import { describe, expect, it } from "vitest";
import {
  computeEstimated1Rm,
  computeWorkoutVolumeKg,
  detectPersonalRecords,
  summarizePersonalRecords,
} from "@/lib/health/workouts";

describe("workout helpers", () => {
  it("computes Epley estimated 1RM and handles 1-rep and invalid inputs", () => {
    expect(computeEstimated1Rm(100, 1)).toBe(100);
    expect(computeEstimated1Rm(100, 5)).toBe(116.67);
    expect(computeEstimated1Rm(0, 10)).toBe(0);
    expect(computeEstimated1Rm(80, 0)).toBe(0);
  });

  it("computes working volume excluding warmup sets", () => {
    const volume = computeWorkoutVolumeKg([
      { reps: 10, weightKg: 40, isWarmup: true },
      { reps: 8, weightKg: 80, isWarmup: false },
      { reps: 8, weightKg: 80, isWarmup: false },
    ]);
    expect(volume).toBe(1280);
  });

  it("detects PRs only against prior history and avoids double-flagging identical sets", () => {
    // Brand-new exercise establishes baseline without PR flag.
    const firstSession = detectPersonalRecords(
      [{ exerciseName: "Bench Press", reps: 8, weightKg: 80 }],
      []
    );
    expect(firstSession).toEqual({ flags: [false], prCount: 0 });

    // Second session beats baseline on set 1, ties on set 2, warmup never flags.
    const secondSession = detectPersonalRecords(
      [
        { exerciseName: "Bench Press", reps: 8, weightKg: 60, isWarmup: true },
        { exerciseName: "bench press", reps: 8, weightKg: 85, isWarmup: false },
        { exerciseName: "Bench Press", reps: 8, weightKg: 85, isWarmup: false },
        { exerciseName: "Bench Press", reps: 10, weightKg: 85, isWarmup: false },
      ],
      [{ exerciseName: "Bench Press", reps: 8, weightKg: 80, isWarmup: false }]
    );
    expect(secondSession.flags).toEqual([false, true, false, true]);
    expect(secondSession.prCount).toBe(2);

    // Bodyweight-only exercise PR tracks max reps.
    const bodyweight = detectPersonalRecords(
      [{ exerciseName: "Pull-Up", reps: 14, weightKg: 0 }],
      [{ exerciseName: "Pull-Up", reps: 12, weightKg: 0, isWarmup: false }]
    );
    expect(bodyweight).toEqual({ flags: [true], prCount: 1 });

    // Heavier single beats max weight even when estimated 1RM is lower (100 < 85*(1+8/30)=107.67).
    const heavySingle = detectPersonalRecords(
      [
        { exerciseName: "  bench   press ", reps: 1, weightKg: 100 },
        { exerciseName: "Bench Press", reps: 0, weightKg: 110 },
      ],
      [{ exerciseName: "Bench Press", reps: 8, weightKg: 85, isWarmup: false }]
    );
    expect(heavySingle).toEqual({ flags: [true, false], prCount: 1 });

    // Bodyweight set does not PR when weighted history already exists for the exercise.
    const weightedVsBodyweight = detectPersonalRecords(
      [{ exerciseName: "Dip", reps: 25, weightKg: 0 }],
      [{ exerciseName: "Dip", reps: 8, weightKg: 20, isWarmup: false }]
    );
    expect(weightedVsBodyweight).toEqual({ flags: [false], prCount: 0 });
  });

  it("summarizes personal records per exercise ignoring warmups", () => {
    const records = summarizePersonalRecords([
      {
        exerciseName: "Back Squat",
        reps: 10,
        weightKg: 60,
        isWarmup: true,
        achievedAt: "2026-12-10T10:00:00.000Z",
      },
      {
        exerciseName: "Back Squat",
        reps: 5,
        weightKg: 120,
        isWarmup: false,
        achievedAt: "2026-12-12T10:00:00.000Z",
      },
      {
        exerciseName: "back squat",
        reps: 5,
        weightKg: 125,
        isWarmup: false,
        achievedAt: "2026-12-17T10:00:00.000Z",
      },
      {
        exerciseName: "Pull-Up",
        reps: 12,
        weightKg: 0,
        isWarmup: false,
        achievedAt: "2026-12-18T10:00:00.000Z",
      },
    ]);

    expect(records).toHaveLength(2);
    expect(records[0]).toMatchObject({
      exerciseName: "Pull-Up",
      bestWeightKg: 0,
      bestReps: 12,
      estimated1RmKg: 0,
    });
    expect(records[1]).toMatchObject({
      exerciseName: "back squat",
      bestWeightKg: 125,
      bestReps: 5,
      totalSets: 2,
    });
  });

  it("aligns max-weight PR summaries and deterministic display names with PR detection", () => {
    const records = summarizePersonalRecords([
      {
        exerciseName: "Bench Press",
        reps: 8,
        weightKg: 85,
        isWarmup: false,
        achievedAt: "2026-12-12T10:00:00.000Z",
      },
      {
        exerciseName: "bench press",
        reps: 1,
        weightKg: 100,
        isWarmup: false,
        achievedAt: "2026-12-18T10:00:00.000Z",
      },
      {
        exerciseName: "Bench Press",
        reps: 1,
        weightKg: 90,
        isWarmup: false,
        achievedAt: "2026-12-19T10:00:00.000Z",
      },
    ]);
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      exerciseName: "Bench Press",
      bestWeightKg: 100,
      bestReps: 8,
      achievedAt: "2026-12-18T10:00:00.000Z",
      totalSets: 3,
    });
    expect(records[0].estimated1RmKg).toBe(computeEstimated1Rm(85, 8));
  });
});
