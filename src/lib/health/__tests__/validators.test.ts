import { describe, expect, it } from "vitest";
import { createExerciseLogSchema } from "@/lib/validators/exercise";
import { createFoodLogSchema } from "@/lib/validators/food";
import { updatePreferencesSchema } from "@/lib/validators/preferences";
import { createSleepLogSchema } from "@/lib/validators/sleep";
import { createWaterLogSchema } from "@/lib/validators/water";

describe("Zod domain validators", () => {
  it("validates water log payloads", () => {
    expect(
      createWaterLogSchema.safeParse({ amountMl: 300, beverageType: "coffee" })
        .success
    ).toBe(true);
    expect(
      createWaterLogSchema.safeParse({ amountMl: -10, beverageType: "water" })
        .success
    ).toBe(false);
  });

  it("validates food log payloads", () => {
    expect(
      createFoodLogSchema.safeParse({
        mealType: "lunch",
        name: "Chicken Bowl",
        calories: 620,
        proteinG: 45,
      }).success
    ).toBe(true);
    expect(createFoodLogSchema.safeParse({ name: "" }).success).toBe(false);
  });

  it("validates exercise with nested strength sets", () => {
    expect(
      createExerciseLogSchema.safeParse({
        title: "Upper Body",
        category: "strength",
        activityType: "lifting",
        durationMinutes: 50,
        sets: [
          {
            exerciseName: "Bench Press",
            setNumber: 1,
            reps: 8,
            weightKg: 70,
            rpe: 8,
          },
        ],
      }).success
    ).toBe(true);
  });

  it("rejects sleep logs where wakeTime is before or equal to bedtime", () => {
    expect(
      createSleepLogSchema.safeParse({
        bedtime: "2026-12-18T07:00:00.000Z",
        wakeTime: "2026-12-18T06:00:00.000Z",
      }).success
    ).toBe(false);

    expect(
      createSleepLogSchema.safeParse({
        bedtime: "2026-12-17T23:00:00.000Z",
        wakeTime: "2026-12-18T07:00:00.000Z",
        qualityRating: 5,
        tags: ["cool_room"],
      }).success
    ).toBe(true);
  });

  it("validates preferences updates", () => {
    expect(
      updatePreferencesSchema.safeParse({
        unitSystem: "imperial",
        waterGoalMl: 3000,
        dynamicHydrationEnabled: true,
      }).success
    ).toBe(true);
  });
});
