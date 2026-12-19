import {
  pgTable,
  text,
  timestamp,
  uuid,
  date,
  doublePrecision,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { user } from "./auth";

export const weightEntries = pgTable(
  "weight_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    date: date("date", { mode: "string" }).notNull(),
    weightKg: doublePrecision("weight_kg").notNull(),
    bodyFatPct: doublePrecision("body_fat_pct"),
    waistCm: doublePrecision("waist_cm"),
    notes: text("notes"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("weight_entries_user_date_idx").on(table.userId, table.date),
  ]
);
