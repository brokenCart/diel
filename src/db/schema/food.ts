import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { NutritionItemDto } from "@/lib/health/nutrition";
import { user } from "./auth";

export const foodLogs = pgTable(
  "food_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    mealType: text("meal_type").notNull().default("snack"),
    name: text("name").notNull(),
    description: text("description"),
    calories: integer("calories").notNull().default(0),
    proteinG: real("protein_g").notNull().default(0),
    carbsG: real("carbs_g").notNull().default(0),
    fatG: real("fat_g").notNull().default(0),
    fiberG: real("fiber_g").notNull().default(0),
    servingSize: real("serving_size"),
    servingUnit: text("serving_unit"),
    servings: real("servings").notNull().default(1),
    loggedAt: timestamp("logged_at", { withTimezone: true }).notNull().defaultNow(),
    fdcId: text("fdc_id"),
    barcode: text("barcode"),
    aiEstimated: boolean("ai_estimated").notNull().default(false),
    photoUrl: text("photo_url"),
    notes: text("notes"),
    source: text("source").notNull().default("manual"),
    externalId: text("external_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    /** When the entry was last edited, by the editing device's clock. Decides sync conflicts. */
    editedAt: timestamp("edited_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("food_logs_user_logged_idx").on(table.userId, table.loggedAt),
    index("food_logs_user_updated_idx").on(table.userId, table.updatedAt),
    uniqueIndex("food_logs_external_unique_idx")
      .on(table.userId, table.source, table.externalId)
      .where(sql`${table.externalId} IS NOT NULL AND ${table.deletedAt} IS NULL`),
  ]
);

export const favoriteMeals = pgTable(
  "favorite_meals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    mealType: text("meal_type").notNull().default("snack"),
    calories: integer("calories").notNull().default(0),
    proteinG: real("protein_g").notNull().default(0),
    carbsG: real("carbs_g").notNull().default(0),
    fatG: real("fat_g").notNull().default(0),
    fiberG: real("fiber_g").notNull().default(0),
    servingSize: real("serving_size"),
    servingUnit: text("serving_unit"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [index("favorite_meals_user_idx").on(table.userId)]
);

export const nutritionCache = pgTable(
  "nutrition_cache",
  {
    cacheKey: text("cache_key").primaryKey(),
    provider: text("provider").notNull(),
    queryType: text("query_type").notNull(),
    payload: jsonb("payload").$type<NutritionItemDto[]>().notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("nutrition_cache_expires_idx").on(table.expiresAt)]
);
