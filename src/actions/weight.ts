"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { weightEntries } from "@/db/schema";
import { requireSessionForAction } from "@/lib/auth-guards";
import {
  fromDisplayLength,
  fromDisplayWeight,
  type WeightUnit,
} from "@/lib/domain/units";

const weightEntrySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  weight: z.number().positive().max(1000),
  unit: z.enum(["kg", "lbs"]),
  bodyFatPct: z.number().min(1).max(75).nullable().optional(),
  waist: z.number().positive().max(300).nullable().optional(),
  notes: z.string().trim().max(300).nullable().optional(),
});

export async function upsertWeightEntryAction(input: {
  date: string;
  weight: number;
  unit: WeightUnit;
  bodyFatPct?: number | null;
  waist?: number | null;
  notes?: string | null;
}) {
  const session = await requireSessionForAction();
  const parsed = weightEntrySchema.parse(input);

  const weightKg =
    Math.round(fromDisplayWeight(parsed.weight, parsed.unit) * 1000) / 1000;
  const waistCm =
    parsed.waist != null
      ? Math.round(fromDisplayLength(parsed.waist, parsed.unit) * 100) / 100
      : null;

  await db
    .insert(weightEntries)
    .values({
      userId: session.user.id,
      date: parsed.date,
      weightKg,
      bodyFatPct: parsed.bodyFatPct ?? null,
      waistCm,
      notes: parsed.notes || null,
    })
    .onConflictDoUpdate({
      target: [weightEntries.userId, weightEntries.date],
      set: {
        weightKg,
        bodyFatPct: parsed.bodyFatPct ?? null,
        waistCm,
        notes: parsed.notes || null,
        updatedAt: new Date(),
      },
    });

  revalidatePath("/dashboard");
  revalidatePath("/personal/weight");
  return { success: true as const };
}

export async function deleteWeightEntryAction(entryId: string) {
  const session = await requireSessionForAction();

  await db
    .delete(weightEntries)
    .where(
      and(
        eq(weightEntries.id, entryId),
        eq(weightEntries.userId, session.user.id)
      )
    );

  revalidatePath("/dashboard");
  revalidatePath("/personal/weight");
  return { success: true as const };
}
