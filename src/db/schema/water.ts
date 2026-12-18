import { sql } from "drizzle-orm";
import {
  index,
  integer,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";

export const waterLogs = pgTable(
  "water_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    amountMl: integer("amount_ml").notNull(),
    beverageType: text("beverage_type").notNull().default("water"),
    hydrationFactor: real("hydration_factor").notNull().default(1.0),
    effectiveMl: integer("effective_ml").notNull(),
    loggedAt: timestamp("logged_at", { withTimezone: true }).notNull().defaultNow(),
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
    index("water_logs_user_logged_idx").on(table.userId, table.loggedAt),
    index("water_logs_user_updated_idx").on(table.userId, table.updatedAt),
    uniqueIndex("water_logs_external_unique_idx")
      .on(table.userId, table.source, table.externalId)
      .where(sql`${table.externalId} IS NOT NULL AND ${table.deletedAt} IS NULL`),
  ]
);

export const waterPresets = pgTable(
  "water_presets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    amountMl: integer("amount_ml").notNull(),
    beverageType: text("beverage_type").notNull().default("water"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [index("water_presets_user_idx").on(table.userId, table.sortOrder)]
);
