import {
  pgTable,
  text,
  timestamp,
  uuid,
  boolean,
  jsonb,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { households } from "./households";

export type PinboardNoteType = "note" | "checklist";

export type PinboardCategory =
  | "general"
  | "house"
  | "emergency"
  | "pets"
  | "travel"
  | "school";

export type PinboardColor =
  | "default"
  | "amber"
  | "emerald"
  | "sky"
  | "rose"
  | "violet";

export interface PinboardChecklistItem {
  id: string;
  text: string;
  checked: boolean;
}

export const pinboardNotes = pgTable("pinboard_notes", {
  id: uuid("id").defaultRandom().primaryKey(),
  householdId: uuid("household_id")
    .notNull()
    .references(() => households.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  noteType: text("note_type")
    .$type<PinboardNoteType>()
    .notNull()
    .default("note"),
  content: text("content"),
  checklistItems: jsonb("checklist_items")
    .$type<PinboardChecklistItem[]>()
    .notNull()
    .default([]),
  category: text("category")
    .$type<PinboardCategory>()
    .notNull()
    .default("general"),
  color: text("color").$type<PinboardColor>().notNull().default("default"),
  isPinned: boolean("is_pinned").notNull().default(false),
  showOnDashboard: boolean("show_on_dashboard").notNull().default(false),
  createdBy: text("created_by").references(() => user.id, {
    onDelete: "set null",
  }),
  updatedBy: text("updated_by").references(() => user.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
