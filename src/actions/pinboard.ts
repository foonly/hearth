"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  pinboardNotes,
  type PinboardCategory,
  type PinboardChecklistItem,
  type PinboardColor,
  type PinboardNoteType,
} from "@/db/schema";
import { requireHouseholdMember } from "@/lib/auth-guards";
import {
  resetChecklistItems,
  toggleChecklistItem,
} from "@/lib/domain/pinboard";

const checklistItemSchema = z.object({
  id: z.string().min(1).max(80),
  text: z.string().trim().min(1).max(200),
  checked: z.boolean(),
});

const noteSchema = z.object({
  householdId: z.string().uuid(),
  title: z.string().trim().min(1, "Title is required").max(120),
  noteType: z.enum(["note", "checklist"]).default("note"),
  content: z.string().max(4000).nullable().optional(),
  checklistItems: z.array(checklistItemSchema).max(100).optional(),
  category: z
    .enum(["general", "house", "emergency", "pets", "travel", "school"])
    .default("general"),
  color: z
    .enum(["default", "amber", "emerald", "sky", "rose", "violet"])
    .default("default"),
  isPinned: z.boolean().default(false),
  showOnDashboard: z.boolean().default(false),
});

export async function createPinboardNoteAction(input: {
  householdId: string;
  title: string;
  noteType: PinboardNoteType;
  content?: string | null;
  checklistItems?: PinboardChecklistItem[];
  category?: PinboardCategory;
  color?: PinboardColor;
  isPinned?: boolean;
  showOnDashboard?: boolean;
}) {
  const parsed = noteSchema.parse(input);
  const { session } = await requireHouseholdMember(parsed.householdId, {
    forAction: true,
  });

  const [created] = await db
    .insert(pinboardNotes)
    .values({
      householdId: parsed.householdId,
      title: parsed.title,
      noteType: parsed.noteType,
      content: parsed.noteType === "note" ? parsed.content?.trim() || null : null,
      checklistItems:
        parsed.noteType === "checklist" ? (parsed.checklistItems ?? []) : [],
      category: parsed.category,
      color: parsed.color,
      isPinned: parsed.isPinned,
      showOnDashboard: parsed.showOnDashboard,
      createdBy: session.user.id,
      updatedBy: session.user.id,
    })
    .returning();

  revalidatePath("/dashboard");
  revalidatePath(`/households/${parsed.householdId}/pinboard`);
  return { success: true as const, note: created };
}

export async function updatePinboardNoteAction(input: {
  noteId: string;
  householdId: string;
  title: string;
  noteType: PinboardNoteType;
  content?: string | null;
  checklistItems?: PinboardChecklistItem[];
  category?: PinboardCategory;
  color?: PinboardColor;
  isPinned?: boolean;
  showOnDashboard?: boolean;
}) {
  const parsed = noteSchema.parse(input);
  const { session } = await requireHouseholdMember(parsed.householdId, {
    forAction: true,
  });

  await db
    .update(pinboardNotes)
    .set({
      title: parsed.title,
      noteType: parsed.noteType,
      content: parsed.noteType === "note" ? parsed.content?.trim() || null : null,
      checklistItems:
        parsed.noteType === "checklist" ? (parsed.checklistItems ?? []) : [],
      category: parsed.category,
      color: parsed.color,
      isPinned: parsed.isPinned,
      showOnDashboard: parsed.showOnDashboard,
      updatedBy: session.user.id,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(pinboardNotes.id, input.noteId),
        eq(pinboardNotes.householdId, parsed.householdId)
      )
    );

  revalidatePath("/dashboard");
  revalidatePath(`/households/${parsed.householdId}/pinboard`);
  return { success: true as const };
}

export async function togglePinboardPinAction(input: {
  householdId: string;
  noteId: string;
  isPinned: boolean;
}) {
  const { session } = await requireHouseholdMember(input.householdId, {
    forAction: true,
  });

  await db
    .update(pinboardNotes)
    .set({
      isPinned: input.isPinned,
      updatedBy: session.user.id,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(pinboardNotes.id, input.noteId),
        eq(pinboardNotes.householdId, input.householdId)
      )
    );

  revalidatePath(`/households/${input.householdId}/pinboard`);
  return { success: true as const };
}

export async function togglePinboardDashboardAction(input: {
  householdId: string;
  noteId: string;
  showOnDashboard: boolean;
}) {
  const { session } = await requireHouseholdMember(input.householdId, {
    forAction: true,
  });

  await db
    .update(pinboardNotes)
    .set({
      showOnDashboard: input.showOnDashboard,
      updatedBy: session.user.id,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(pinboardNotes.id, input.noteId),
        eq(pinboardNotes.householdId, input.householdId)
      )
    );

  revalidatePath("/dashboard");
  revalidatePath(`/households/${input.householdId}/pinboard`);
  return { success: true as const };
}

export async function toggleChecklistItemAction(input: {
  householdId: string;
  noteId: string;
  itemId: string;
}) {
  const { session } = await requireHouseholdMember(input.householdId, {
    forAction: true,
  });

  const [existing] = await db
    .select({ checklistItems: pinboardNotes.checklistItems })
    .from(pinboardNotes)
    .where(
      and(
        eq(pinboardNotes.id, input.noteId),
        eq(pinboardNotes.householdId, input.householdId)
      )
    )
    .limit(1);

  if (!existing) {
    throw new Error("Note not found.");
  }

  const nextItems = toggleChecklistItem(
    existing.checklistItems ?? [],
    input.itemId
  );

  await db
    .update(pinboardNotes)
    .set({
      checklistItems: nextItems,
      updatedBy: session.user.id,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(pinboardNotes.id, input.noteId),
        eq(pinboardNotes.householdId, input.householdId)
      )
    );

  revalidatePath("/dashboard");
  revalidatePath(`/households/${input.householdId}/pinboard`);
  return { success: true as const, checklistItems: nextItems };
}

export async function resetChecklistAction(input: {
  householdId: string;
  noteId: string;
}) {
  const { session } = await requireHouseholdMember(input.householdId, {
    forAction: true,
  });

  const [existing] = await db
    .select({ checklistItems: pinboardNotes.checklistItems })
    .from(pinboardNotes)
    .where(
      and(
        eq(pinboardNotes.id, input.noteId),
        eq(pinboardNotes.householdId, input.householdId)
      )
    )
    .limit(1);

  if (!existing) {
    throw new Error("Note not found.");
  }

  const nextItems = resetChecklistItems(existing.checklistItems ?? []);

  await db
    .update(pinboardNotes)
    .set({
      checklistItems: nextItems,
      updatedBy: session.user.id,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(pinboardNotes.id, input.noteId),
        eq(pinboardNotes.householdId, input.householdId)
      )
    );

  revalidatePath("/dashboard");
  revalidatePath(`/households/${input.householdId}/pinboard`);
  return { success: true as const };
}

export async function deletePinboardNoteAction(input: {
  householdId: string;
  noteId: string;
}) {
  await requireHouseholdMember(input.householdId, { forAction: true });

  await db
    .delete(pinboardNotes)
    .where(
      and(
        eq(pinboardNotes.id, input.noteId),
        eq(pinboardNotes.householdId, input.householdId)
      )
    );

  revalidatePath("/dashboard");
  revalidatePath(`/households/${input.householdId}/pinboard`);
  return { success: true as const };
}
