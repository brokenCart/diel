import { describe, expect, it } from "vitest";
import {
  BEVERAGE_FACTORS,
  computeDynamicWaterGoal,
  computeEffectiveMl,
} from "../hydration";

describe("hydration calculations", () => {
  it("applies beverage hydration factors", () => {
    expect(BEVERAGE_FACTORS.water).toBe(1.0);
    expect(computeEffectiveMl(500, "water")).toEqual({
      hydrationFactor: 1.0,
      effectiveMl: 500,
    });
    expect(computeEffectiveMl(250, "coffee")).toEqual({
      hydrationFactor: 0.8,
      effectiveMl: 200,
    });
    expect(computeEffectiveMl(500, "electrolytes")).toEqual({
      hydrationFactor: 1.15,
      effectiveMl: 575,
    });
    expect(computeEffectiveMl(200, "tea")).toEqual({
      hydrationFactor: 0.9,
      effectiveMl: 180,
    });
  });

  it("falls back to other factor for unknown beverage types", () => {
    expect(computeEffectiveMl(100, "unknown_drink")).toEqual({
      hydrationFactor: 0.85,
      effectiveMl: 85,
    });
  });

  it("computes dynamic water goal with exercise bonus when enabled", () => {
    expect(computeDynamicWaterGoal(2500, 45, true, 12)).toEqual({
      baseGoalMl: 2500,
      exerciseBonusMl: 540,
      effectiveGoalMl: 3040,
    });

    expect(computeDynamicWaterGoal(2500, 45, false, 12)).toEqual({
      baseGoalMl: 2500,
      exerciseBonusMl: 0,
      effectiveGoalMl: 2500,
    });
  });
});
