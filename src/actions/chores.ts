"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { choreCompletions, chores, type RecurrenceType } from "@/db/schema";
import { requireHouseholdMember } from "@/lib/auth-guards";
import { computeNextDueDate } from "@/lib/domain/chores";
import { getTodayDateString } from "@/lib/utils";

const choreSchema = z.object({
  householdId: z.string().uuid(),
  title: z.string().trim().min(1, "Title is required").max(120),
  description: z.string().trim().max(500).optional(),
  recurrenceType: z.enum([
    "none",
    "daily",
    "weekly",
    "monthly",
    "custom_days",
  ]),
  recurrenceInterval: z.number().int().min(1).max(365).default(1),
  recurrenceDaysOfWeek: z.array(z.number().int().min(0).max(6)).nullable().optional(),
  assignedToUserId: z.string().nullable().optional(),
  nextDueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

export async function createChoreAction(input: {
  householdId: string;
  title: string;
  description?: string;
  recurrenceType: RecurrenceType;
  recurrenceInterval?: number;
  recurrenceDaysOfWeek?: number[] | null;
  assignedToUserId?: string | null;
  nextDueDate?: string | null;
}) {
  const parsed = choreSchema.parse({
    ...input,
    recurrenceInterval: input.recurrenceInterval ?? 1,
  });
  const { session } = await requireHouseholdMember(parsed.householdId, {
    forAction: true,
  });

  const [created] = await db
    .insert(chores)
    .values({
      householdId: parsed.householdId,
      title: parsed.title,
      description: parsed.description || null,
      recurrenceType: parsed.recurrenceType,
      recurrenceInterval: parsed.recurrenceInterval,
      recurrenceDaysOfWeek:
        parsed.recurrenceType === "weekly" &&
        parsed.recurrenceDaysOfWeek &&
        parsed.recurrenceDaysOfWeek.length > 0
          ? parsed.recurrenceDaysOfWeek
          : null,
      assignedToUserId: parsed.assignedToUserId || null,
      nextDueDate: parsed.nextDueDate || getTodayDateString(),
      createdBy: session.user.id,
    })
    .returning();

  revalidatePath("/dashboard");
  revalidatePath(`/households/${parsed.householdId}/chores`);
  return { success: true as const, chore: created };
}

export async function updateChoreAction(input: {
  choreId: string;
  householdId: string;
  title: string;
  description?: string;
  recurrenceType: RecurrenceType;
  recurrenceInterval?: number;
  recurrenceDaysOfWeek?: number[] | null;
  assignedToUserId?: string | null;
  nextDueDate?: string | null;
}) {
  const parsed = choreSchema.parse({
    ...input,
    recurrenceInterval: input.recurrenceInterval ?? 1,
  });
  await requireHouseholdMember(parsed.householdId, { forAction: true });

  await db
    .update(chores)
    .set({
      title: parsed.title,
      description: parsed.description || null,
      recurrenceType: parsed.recurrenceType,
      recurrenceInterval: parsed.recurrenceInterval,
      recurrenceDaysOfWeek:
        parsed.recurrenceType === "weekly" &&
        parsed.recurrenceDaysOfWeek &&
        parsed.recurrenceDaysOfWeek.length > 0
          ? parsed.recurrenceDaysOfWeek
          : null,
      assignedToUserId: parsed.assignedToUserId || null,
      nextDueDate: parsed.nextDueDate || null,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(chores.id, input.choreId),
        eq(chores.householdId, parsed.householdId)
      )
    );

  revalidatePath("/dashboard");
  revalidatePath(`/households/${parsed.householdId}/chores`);
  return { success: true as const };
}

export async function completeChoreAction(input: {
  choreId: string;
  householdId: string;
  notes?: string;
}) {
  const { session } = await requireHouseholdMember(input.householdId, {
    forAction: true,
  });

  const [chore] = await db
    .select()
    .from(chores)
    .where(
      and(
        eq(chores.id, input.choreId),
        eq(chores.householdId, input.householdId)
      )
    )
    .limit(1);

  if (!chore) {
    throw new Error("Chore not found.");
  }

  const today = getTodayDateString();
  const nextDue = computeNextDueDate(
    {
      recurrenceType: chore.recurrenceType,
      recurrenceInterval: chore.recurrenceInterval,
      recurrenceDaysOfWeek: chore.recurrenceDaysOfWeek,
    },
    today
  );

  await db.transaction(async (tx) => {
    await tx.insert(choreCompletions).values({
      choreId: chore.id,
      householdId: input.householdId,
      completedByUserId: session.user.id,
      notes: input.notes?.trim() || null,
    });

    await tx
      .update(chores)
      .set({
        nextDueDate: nextDue,
        isArchived: chore.recurrenceType === "none" ? true : chore.isArchived,
        updatedAt: new Date(),
      })
      .where(eq(chores.id, chore.id));
  });

  revalidatePath("/dashboard");
  revalidatePath(`/households/${input.householdId}/chores`);
  return { success: true as const, nextDueDate: nextDue };
}

export async function deleteChoreAction(input: {
  choreId: string;
  householdId: string;
}) {
  await requireHouseholdMember(input.householdId, { forAction: true });

  await db
    .delete(chores)
    .where(
      and(
        eq(chores.id, input.choreId),
        eq(chores.householdId, input.householdId)
      )
    );

  revalidatePath("/dashboard");
  revalidatePath(`/households/${input.householdId}/chores`);
  return { success: true as const };
}
