import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { user } from "./auth";

export const sleepLogs = pgTable(
  "sleep_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    bedtime: timestamp("bedtime", { withTimezone: true }).notNull(),
    wakeTime: timestamp("wake_time", { withTimezone: true }).notNull(),
    sleepDate: date("sleep_date", { mode: "string" }).notNull(),
    durationMinutes: integer("duration_minutes").notNull(),
    isNap: boolean("is_nap").notNull().default(false),
    /** Null when nobody rated it, as with imported nights. */
    qualityRating: integer("quality_rating"),
    latencyMinutes: integer("latency_minutes"),
    wakeUpsCount: integer("wake_ups_count"),
    deepMinutes: integer("deep_minutes"),
    remMinutes: integer("rem_minutes"),
    lightMinutes: integer("light_minutes"),
    awakeMinutes: integer("awake_minutes"),
    tags: text("tags")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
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
    index("sleep_logs_user_updated_idx").on(table.userId, table.updatedAt),
    index("sleep_logs_user_date_idx").on(table.userId, table.sleepDate),
    uniqueIndex("sleep_logs_external_unique_idx")
      .on(table.userId, table.source, table.externalId)
      .where(sql`${table.externalId} IS NOT NULL AND ${table.deletedAt} IS NULL`),
  ]
);
