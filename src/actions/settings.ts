"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { user, type PersonalModule } from "@/db/schema";
import { requireSessionForAction } from "@/lib/auth-guards";
import { fromDisplayWeight, type WeightUnit } from "@/lib/domain/units";

const settingsSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  weightUnit: z.enum(["kg", "lbs"]),
  goalWeight: z.number().positive().max(1000).nullable().optional(),
  enabledPersonalModules: z.array(z.enum(["workouts", "weight"])),
});

export async function updateSettingsAction(input: {
  name: string;
  weightUnit: WeightUnit;
  goalWeight?: number | null;
  enabledPersonalModules: PersonalModule[];
}) {
  const session = await requireSessionForAction();
  const parsed = settingsSchema.parse(input);

  const goalWeightKg =
    parsed.goalWeight != null
      ? Math.round(fromDisplayWeight(parsed.goalWeight, parsed.weightUnit) * 1000) /
        1000
      : null;

  await db
    .update(user)
    .set({
      name: parsed.name,
      weightUnit: parsed.weightUnit,
      goalWeightKg,
      enabledPersonalModules: parsed.enabledPersonalModules,
      updatedAt: new Date(),
    })
    .where(eq(user.id, session.user.id));

  revalidatePath("/", "layout");
  revalidatePath("/dashboard");
  revalidatePath("/personal/weight");
  revalidatePath("/personal/workouts");
  revalidatePath("/settings");
  return { success: true as const };
}
