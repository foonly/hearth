"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { dinnerPlans, meals } from "@/db/schema";
import { requireHouseholdMember } from "@/lib/auth-guards";

const mealSchema = z.object({
  householdId: z.string().uuid(),
  name: z.string().trim().min(1, "Meal name is required").max(120),
  description: z.string().trim().max(500).optional(),
  recipeUrl: z
    .string()
    .trim()
    .url("Must be a valid URL")
    .or(z.literal(""))
    .optional(),
  prepMinutes: z.number().int().min(1).max(600).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(30)).optional(),
});

const dinnerPlanSchema = z.object({
  householdId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mealId: z.string().uuid().nullable().optional(),
  customTitle: z.string().trim().max(120).nullable().optional(),
  cookUserId: z.string().nullable().optional(),
  notes: z.string().trim().max(400).nullable().optional(),
});

export async function createMealAction(input: {
  householdId: string;
  name: string;
  description?: string;
  recipeUrl?: string;
  prepMinutes?: number | null;
  tags?: string[];
}) {
  const parsed = mealSchema.parse(input);
  const { session } = await requireHouseholdMember(parsed.householdId, {
    forAction: true,
  });

  const [meal] = await db
    .insert(meals)
    .values({
      householdId: parsed.householdId,
      name: parsed.name,
      description: parsed.description || null,
      recipeUrl: parsed.recipeUrl || null,
      prepMinutes: parsed.prepMinutes ?? null,
      tags: parsed.tags ?? [],
      createdBy: session.user.id,
    })
    .returning();

  revalidatePath(`/households/${parsed.householdId}/dinners`);
  return { success: true as const, meal };
}

export async function updateMealAction(input: {
  mealId: string;
  householdId: string;
  name: string;
  description?: string;
  recipeUrl?: string;
  prepMinutes?: number | null;
  tags?: string[];
}) {
  const parsed = mealSchema.parse(input);
  await requireHouseholdMember(parsed.householdId, { forAction: true });

  await db
    .update(meals)
    .set({
      name: parsed.name,
      description: parsed.description || null,
      recipeUrl: parsed.recipeUrl || null,
      prepMinutes: parsed.prepMinutes ?? null,
      tags: parsed.tags ?? [],
      updatedAt: new Date(),
    })
    .where(
      and(eq(meals.id, input.mealId), eq(meals.householdId, parsed.householdId))
    );

  revalidatePath("/dashboard");
  revalidatePath(`/households/${parsed.householdId}/dinners`);
  return { success: true as const };
}

export async function deleteMealAction(input: {
  mealId: string;
  householdId: string;
}) {
  await requireHouseholdMember(input.householdId, { forAction: true });

  await db
    .delete(meals)
    .where(
      and(eq(meals.id, input.mealId), eq(meals.householdId, input.householdId))
    );

  revalidatePath("/dashboard");
  revalidatePath(`/households/${input.householdId}/dinners`);
  return { success: true as const };
}

export async function upsertDinnerPlanAction(input: {
  householdId: string;
  date: string;
  mealId?: string | null;
  customTitle?: string | null;
  cookUserId?: string | null;
  notes?: string | null;
}) {
  const parsed = dinnerPlanSchema.parse(input);
  await requireHouseholdMember(parsed.householdId, { forAction: true });

  if (!parsed.mealId && !parsed.customTitle) {
    throw new Error("Select a saved meal or enter a custom dinner title.");
  }

  await db
    .insert(dinnerPlans)
    .values({
      householdId: parsed.householdId,
      date: parsed.date,
      mealId: parsed.mealId || null,
      customTitle: parsed.customTitle || null,
      cookUserId: parsed.cookUserId || null,
      notes: parsed.notes || null,
    })
    .onConflictDoUpdate({
      target: [dinnerPlans.householdId, dinnerPlans.date],
      set: {
        mealId: parsed.mealId || null,
        customTitle: parsed.customTitle || null,
        cookUserId: parsed.cookUserId || null,
        notes: parsed.notes || null,
        updatedAt: new Date(),
      },
    });

  revalidatePath("/dashboard");
  revalidatePath(`/households/${parsed.householdId}/dinners`);
  return { success: true as const };
}

export async function clearDinnerPlanAction(input: {
  householdId: string;
  date: string;
}) {
  await requireHouseholdMember(input.householdId, { forAction: true });

  await db
    .delete(dinnerPlans)
    .where(
      and(
        eq(dinnerPlans.householdId, input.householdId),
        eq(dinnerPlans.date, input.date)
      )
    );

  revalidatePath("/dashboard");
  revalidatePath(`/households/${input.householdId}/dinners`);
  return { success: true as const };
}
