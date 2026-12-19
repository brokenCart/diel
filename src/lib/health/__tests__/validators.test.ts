import { describe, expect, it } from "vitest";
import {
  createExerciseLibrarySchema,
  createExerciseLogSchema,
  createWorkoutTemplateSchema,
  updateExerciseLogSchema,
  updateWorkoutTemplateSchema,
} from "@/lib/validators/exercise";
import {
  createFoodLogSchema,
  nutritionSearchQuerySchema,
  updateFoodLogSchema,
} from "@/lib/validators/food";
import { updatePreferencesSchema } from "@/lib/validators/preferences";
import {
  aiCoachOutputSchema,
  aiMealEstimateOutputSchema,
  estimateMealRequestSchema,
  updateAiSettingsSchema,
} from "@/lib/validators/ai";
import { createSleepLogSchema } from "@/lib/validators/sleep";
import { PREFERENCES_SYNC_ID, syncMutationSchema } from "@/lib/validators/sync";
import { createWaterLogSchema } from "@/lib/validators/water";
import { importBatchSchema, MAX_IMPORT_BATCH } from "@/lib/validators/import";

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

  it("validates nutrition search queries and barcode parameters", () => {
    expect(nutritionSearchQuerySchema.safeParse({ q: "oats" }).success).toBe(true);
    expect(
      nutritionSearchQuerySchema.safeParse({
        barcode: "049000028904",
        source: "openfoodfacts",
      }).success
    ).toBe(true);
    expect(nutritionSearchQuerySchema.safeParse({}).success).toBe(false);
    expect(
      nutritionSearchQuerySchema.safeParse({ barcode: "abc123" }).success
    ).toBe(false);
    expect(nutritionSearchQuerySchema.safeParse({ q: "a" }).success).toBe(false);
    expect(
      nutritionSearchQuerySchema.safeParse({ barcode: "123456789012345" })
        .success
    ).toBe(false);
    expect(
      nutritionSearchQuerySchema.safeParse({ q: "oats", source: "other" }).success
    ).toBe(false);
  });

  it("validates custom exercise library items and workout templates", () => {
    expect(
      createExerciseLibrarySchema.safeParse({
        name: "Incline Press",
        category: "strength",
        muscleGroup: "chest",
      }).success
    ).toBe(true);

    expect(
      createWorkoutTemplateSchema.safeParse({
        name: "Push Day",
        category: "strength",
        exercises: [
          {
            exerciseName: "Barbell Bench Press",
            targetSets: 4,
            targetReps: 8,
            targetWeightKg: 80,
            restSeconds: 120,
          },
        ],
      }).success
    ).toBe(true);

    expect(
      createWorkoutTemplateSchema.safeParse({
        name: "Empty",
        exercises: [],
      }).success
    ).toBe(false);
    expect(
      createWorkoutTemplateSchema.safeParse({
        name: "Bad sets",
        exercises: [{ exerciseName: "Squat", targetSets: 0, targetReps: 0 }],
      }).success
    ).toBe(false);
    expect(
      updateWorkoutTemplateSchema.safeParse({ name: "Renamed Push" }).success
    ).toBe(true);
  });

  it("accepts fdcId/barcode on food logs and templateId on exercise logs", () => {
    expect(
      createFoodLogSchema.safeParse({
        mealType: "breakfast",
        name: "Rolled Oats",
        calories: 300,
        fdcId: "173904",
        barcode: "049000028904",
      }).success
    ).toBe(true);

    expect(
      createExerciseLogSchema.safeParse({
        title: "Push Day",
        category: "strength",
        durationMinutes: 45,
        templateId: "550e8400-e29b-41d4-a716-446655440000",
      }).success
    ).toBe(true);
  });

  it("validates secondary sync mutations and preferences constraints", () => {
    const nowIso = "2026-12-18T10:00:00.000Z";
    const id = "550e8400-e29b-41d4-a716-446655440000";

    for (const domain of ["presets", "favorites", "templates"] as const) {
      expect(
        syncMutationSchema.safeParse({
          domain,
          op: "upsert",
          id,
          editedAt: nowIso,
          data: {},
        }).success
      ).toBe(true);
      expect(
        syncMutationSchema.safeParse({
          domain,
          op: "delete",
          id: "not-a-uuid",
          editedAt: nowIso,
        }).success
      ).toBe(false);
    }

    expect(
      syncMutationSchema.safeParse({
        domain: "preferences",
        op: "upsert",
        id: PREFERENCES_SYNC_ID,
        editedAt: nowIso,
        data: { waterGoalMl: 3000 },
      }).success
    ).toBe(true);

    expect(
      syncMutationSchema.safeParse({
        domain: "preferences",
        op: "delete",
        id: PREFERENCES_SYNC_ID,
        editedAt: nowIso,
      }).success
    ).toBe(false);

    expect(
      syncMutationSchema.safeParse({
        domain: "preferences",
        op: "upsert",
        id,
        editedAt: nowIso,
        data: { waterGoalMl: 3000 },
      }).success
    ).toBe(false);
  });

  it("validates Phase 4 AI settings, meal estimation, coach output, and food AI fields", () => {
    expect(updateAiSettingsSchema.safeParse({}).success).toBe(false);
    expect(updateAiSettingsSchema.safeParse({ aiProvider: "openai" }).success).toBe(true);
    expect(updateAiSettingsSchema.safeParse({ apiKey: null }).success).toBe(true);
    expect(updateAiSettingsSchema.safeParse({ apiKey: "short" }).success).toBe(false);

    expect(estimateMealRequestSchema.safeParse({}).success).toBe(false);
    expect(
      estimateMealRequestSchema.safeParse({ text: "2 eggs and toast" }).success
    ).toBe(true);
    expect(
      estimateMealRequestSchema.safeParse({
        imageDataUrl: "data:image/jpeg;base64,/9j/4A==",
      }).success
    ).toBe(true);

    expect(
      aiMealEstimateOutputSchema.safeParse({
        mealType: "breakfast",
        items: [
          {
            name: "Scrambled eggs",
            calories: 180,
            proteinG: 12,
            carbsG: 2,
            fatG: 14,
            fiberG: 0,
            servingSize: 2,
            servingUnit: "eggs",
            servings: 1,
            confidence: "high",
            notes: null,
          },
        ],
      }).success
    ).toBe(true);

    expect(
      aiCoachOutputSchema.safeParse({
        insights: [
          {
            insightType: "weekly_summary",
            title: "Water hit goal 5 days",
            summary: "Hydration averaged 2,420 ml over the last 7 days.",
            highlights: ["Water goal met on 5 of 7 days"],
          },
        ],
      }).success
    ).toBe(true);

    expect(
      createFoodLogSchema.safeParse({
        mealType: "lunch",
        name: "Rice bowl",
        calories: 520,
        aiEstimated: true,
        source: "ai",
        photoUrl: "https://cdn.example.com/meals/u1/pic.jpg",
      }).success
    ).toBe(true);
    expect(
      createFoodLogSchema.safeParse({ name: "Rice bowl", photoUrl: "javascript:alert(1)" }).success
    ).toBe(false);
  });

  it("accepts unrated sleep and limits import batches", () => {
    const night = { bedtime: "2026-12-10T17:00:00.000Z", wakeTime: "2026-12-11T01:00:00.000Z" };
    expect(createSleepLogSchema.parse(night).qualityRating).toBeNull();
    expect(createSleepLogSchema.safeParse({ ...night, qualityRating: 6 }).success).toBe(false);

    const record = { domain: "water", externalId: "water:1", data: {} };
    const batch = (count: number) => ({ records: Array.from({ length: count }, () => record) });
    expect(importBatchSchema.safeParse(batch(MAX_IMPORT_BATCH)).success).toBe(true);
    expect(importBatchSchema.safeParse(batch(MAX_IMPORT_BATCH + 1)).success).toBe(false);
    expect(importBatchSchema.safeParse(batch(0)).success).toBe(false);
  });

  it("strips server-managed fields and enforces sleep, exercise, and timezone guards", () => {
    const templateParsed = updateWorkoutTemplateSchema.parse({
      id: "550e8400-e29b-41d4-a716-446655440000",
      name: "Updated Push",
    });
    expect("id" in templateParsed).toBe(false);

    const foodParsed = updateFoodLogSchema.parse({ name: "Eggs", source: "ai" });
    expect("source" in foodParsed).toBe(false);

    expect(
      createExerciseLogSchema.safeParse({
        title: "Run",
        durationMinutes: 30,
        startedAt: "2026-12-18T10:00:00.000Z",
        endedAt: "2026-12-18T09:30:00.000Z",
      }).success
    ).toBe(false);
    expect(
      updateExerciseLogSchema.safeParse({
        startedAt: "2026-12-18T10:00:00.000Z",
        endedAt: "2026-12-18T09:30:00.000Z",
      }).success
    ).toBe(false);

    expect(
      createSleepLogSchema.safeParse({
        bedtime: "2026-12-17T00:00:00.000Z",
        wakeTime: "2026-12-18T01:00:00.000Z",
      }).success
    ).toBe(false);
    expect(
      createSleepLogSchema.safeParse({
        bedtime: "2026-12-17T23:00:00.000Z",
        wakeTime: "2026-12-18T07:00:00.000Z",
        latencyMinutes: 500,
      }).success
    ).toBe(false);
    expect(
      createSleepLogSchema.safeParse({
        bedtime: "2026-12-17T23:00:00.000Z",
        wakeTime: "2026-12-18T07:00:00.000Z",
        deepMinutes: 200,
        remMinutes: 200,
        lightMinutes: 200,
      }).success
    ).toBe(false);
    expect(
      createSleepLogSchema.safeParse({
        bedtime: "2026-12-17T23:00:00.000Z",
        wakeTime: "2026-12-18T07:00:00.000Z",
        timezone: "Mars/Olympus",
      }).success
    ).toBe(false);
    expect(updatePreferencesSchema.safeParse({ timezone: "Mars/Olympus" }).success).toBe(false);
    expect(updatePreferencesSchema.safeParse({ timezone: "Asia/Kolkata" }).success).toBe(true);
  });
});
