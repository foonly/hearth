import {
  pgTable,
  text,
  timestamp,
  uuid,
  integer,
  boolean,
  date,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { households } from "./households";

export type RecurrenceType =
  | "none"
  | "daily"
  | "weekly"
  | "monthly"
  | "custom_days";

export const chores = pgTable("chores", {
  id: uuid("id").defaultRandom().primaryKey(),
  householdId: uuid("household_id")
    .notNull()
    .references(() => households.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  recurrenceType: text("recurrence_type")
    .$type<RecurrenceType>()
    .notNull()
    .default("none"),
  recurrenceInterval: integer("recurrence_interval").notNull().default(1),
  recurrenceDaysOfWeek: integer("recurrence_days_of_week").array(),
  assignedToUserId: text("assigned_to_user_id").references(() => user.id, {
    onDelete: "set null",
  }),
  nextDueDate: date("next_due_date", { mode: "string" }),
  isArchived: boolean("is_archived").notNull().default(false),
  createdBy: text("created_by")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const choreCompletions = pgTable("chore_completions", {
  id: uuid("id").defaultRandom().primaryKey(),
  choreId: uuid("chore_id")
    .notNull()
    .references(() => chores.id, { onDelete: "cascade" }),
  householdId: uuid("household_id")
    .notNull()
    .references(() => households.id, { onDelete: "cascade" }),
  completedByUserId: text("completed_by_user_id").references(() => user.id, {
    onDelete: "set null",
  }),
  completedAt: timestamp("completed_at").notNull().defaultNow(),
  notes: text("notes"),
});
