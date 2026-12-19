import {
  pgTable,
  text,
  timestamp,
  uuid,
  integer,
  date,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { households } from "./households";

export const meals = pgTable("meals", {
  id: uuid("id").defaultRandom().primaryKey(),
  householdId: uuid("household_id")
    .notNull()
    .references(() => households.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  recipeUrl: text("recipe_url"),
  prepMinutes: integer("prep_minutes"),
  tags: text("tags").array().notNull().default([]),
  createdBy: text("created_by")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const dinnerPlans = pgTable(
  "dinner_plans",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    date: date("date", { mode: "string" }).notNull(),
    mealId: uuid("meal_id").references(() => meals.id, {
      onDelete: "set null",
    }),
    customTitle: text("custom_title"),
    cookUserId: text("cook_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    notes: text("notes"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("dinner_plans_household_date_idx").on(
      table.householdId,
      table.date
    ),
  ]
);
