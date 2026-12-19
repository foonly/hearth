import {
  pgTable,
  text,
  timestamp,
  uuid,
  integer,
  boolean,
  date,
  doublePrecision,
} from "drizzle-orm/pg-core";
import { user } from "./auth";

export type WorkoutCategory =
  | "strength"
  | "cardio"
  | "mobility"
  | "sport"
  | "walk"
  | "other";

export type ExerciseType = "strength" | "cardio" | "bodyweight";

export const workoutTemplates = pgTable("workout_templates", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  category: text("category")
    .$type<WorkoutCategory>()
    .notNull()
    .default("other"),
  defaultPoints: integer("default_points").notNull().default(2),
  defaultDurationMinutes: integer("default_duration_minutes"),
  scheduledDaysOfWeek: integer("scheduled_days_of_week").array(),
  notes: text("notes"),
  isArchived: boolean("is_archived").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const workoutTemplateExercises = pgTable("workout_template_exercises", {
  id: uuid("id").defaultRandom().primaryKey(),
  templateId: uuid("template_id")
    .notNull()
    .references(() => workoutTemplates.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  exerciseType: text("exercise_type")
    .$type<ExerciseType>()
    .notNull()
    .default("strength"),
  targetSets: integer("target_sets"),
  targetReps: text("target_reps"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const workoutSessions = pgTable("workout_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  templateId: uuid("template_id").references(() => workoutTemplates.id, {
    onDelete: "set null",
  }),
  title: text("title").notNull(),
  category: text("category")
    .$type<WorkoutCategory>()
    .notNull()
    .default("other"),
  date: date("date", { mode: "string" }).notNull(),
  points: integer("points").notNull().default(1),
  durationMinutes: integer("duration_minutes"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const workoutSets = pgTable("workout_sets", {
  id: uuid("id").defaultRandom().primaryKey(),
  sessionId: uuid("session_id")
    .notNull()
    .references(() => workoutSessions.id, { onDelete: "cascade" }),
  exerciseName: text("exercise_name").notNull(),
  exerciseType: text("exercise_type")
    .$type<ExerciseType>()
    .notNull()
    .default("strength"),
  setNumber: integer("set_number").notNull(),
  reps: integer("reps"),
  weightKg: doublePrecision("weight_kg"),
  durationSeconds: integer("duration_seconds"),
  distanceKm: doublePrecision("distance_km"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
