import { boolean, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth";

export const userPreferences = pgTable("user_preferences", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  unitSystem: text("unit_system").notNull().default("metric"),
  timezone: text("timezone").notNull().default("UTC"),
  waterGoalMl: integer("water_goal_ml").notNull().default(2500),
  calorieGoalKcal: integer("calorie_goal_kcal").notNull().default(2000),
  proteinGoalG: integer("protein_goal_g").notNull().default(150),
  carbsGoalG: integer("carbs_goal_g").notNull().default(200),
  fatGoalG: integer("fat_goal_g").notNull().default(65),
  exerciseGoalMinutes: integer("exercise_goal_minutes").notNull().default(30),
  sleepGoalMinutes: integer("sleep_goal_minutes").notNull().default(480),
  dynamicHydrationEnabled: boolean("dynamic_hydration_enabled").notNull().default(true),
  hydrationMlPerExerciseMin: integer("hydration_ml_per_exercise_min").notNull().default(12),
  aiProvider: text("ai_provider").notNull().default("gemini"),
  encryptedAiApiKey: text("encrypted_ai_api_key"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
