"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  user,
  workoutSessions,
  workoutSets,
  workoutTemplateExercises,
  workoutTemplates,
  type ExerciseType,
  type WorkoutCategory,
  type WorkoutMode,
} from "@/db/schema";
import { requireSessionForAction } from "@/lib/auth-guards";
import {
  fromDisplayDistance,
  fromDisplayWeight,
  type WeightUnit,
} from "@/lib/domain/units";
import { STARTER_ACTIVITY_PRESETS } from "@/lib/domain/workouts";
import { getTodayDateString } from "@/lib/utils";

const categoryEnum = z.enum([
  "strength",
  "cardio",
  "mobility",
  "sport",
  "walk",
  "other",
]);

const exerciseTypeEnum = z.enum(["strength", "cardio", "bodyweight"]);

const templateExerciseSchema = z.object({
  name: z.string().trim().min(1).max(100),
  exerciseType: exerciseTypeEnum.default("strength"),
  targetSets: z.number().int().min(1).max(30).nullable().optional(),
  targetReps: z.string().trim().max(30).nullable().optional(),
});

const templateSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  category: categoryEnum.default("other"),
  defaultPoints: z.number().int().min(0).max(100).default(2),
  defaultDurationMinutes: z.number().int().min(1).max(600).nullable().optional(),
  scheduledDaysOfWeek: z
    .array(z.number().int().min(0).max(6))
    .nullable()
    .optional(),
  notes: z.string().trim().max(400).nullable().optional(),
  exercises: z.array(templateExerciseSchema).optional(),
});

const preferencesSchema = z.object({
  workoutMode: z.enum(["simple", "full"]),
  dailyActivityPointGoal: z.number().int().min(1).max(100).nullable().optional(),
  weeklyActivityPointGoal: z.number().int().min(1).max(500).nullable().optional(),
});

const quickLogSchema = z.object({
  templateId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1, "Title is required").max(120),
  category: categoryEnum.default("other"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  points: z.number().int().min(0).max(100).default(1),
  durationMinutes: z.number().int().min(1).max(600).nullable().optional(),
  notes: z.string().trim().max(400).nullable().optional(),
});

const fullSessionSchema = z.object({
  templateId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1, "Title is required").max(120),
  category: categoryEnum.default("strength"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  points: z.number().int().min(0).max(100).default(3),
  durationMinutes: z.number().int().min(1).max(600).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
  unit: z.enum(["kg", "lbs"]),
  sets: z.array(
    z.object({
      exerciseName: z.string().trim().min(1).max(100),
      exerciseType: exerciseTypeEnum,
      setNumber: z.number().int().min(1),
      reps: z.number().int().min(0).max(1000).nullable().optional(),
      weight: z.number().min(0).max(2000).nullable().optional(),
      durationMinutes: z.number().min(0).max(600).nullable().optional(),
      distance: z.number().min(0).max(500).nullable().optional(),
    })
  ),
});

export async function updateWorkoutPreferencesAction(input: {
  workoutMode: WorkoutMode;
  dailyActivityPointGoal?: number | null;
  weeklyActivityPointGoal?: number | null;
}) {
  const session = await requireSessionForAction();
  const parsed = preferencesSchema.parse(input);

  await db
    .update(user)
    .set({
      workoutMode: parsed.workoutMode,
      dailyActivityPointGoal: parsed.dailyActivityPointGoal ?? null,
      weeklyActivityPointGoal: parsed.weeklyActivityPointGoal ?? null,
      updatedAt: new Date(),
    })
    .where(eq(user.id, session.user.id));

  revalidatePath("/dashboard");
  revalidatePath("/personal/workouts");
  return { success: true as const };
}

export async function seedStarterActivitiesAction() {
  const session = await requireSessionForAction();

  await db.insert(workoutTemplates).values(
    STARTER_ACTIVITY_PRESETS.map((preset) => ({
      userId: session.user.id,
      name: preset.name,
      category: preset.category,
      defaultPoints: preset.defaultPoints,
      defaultDurationMinutes: preset.defaultDurationMinutes,
    }))
  );

  revalidatePath("/dashboard");
  revalidatePath("/personal/workouts");
  return { success: true as const };
}

export async function createWorkoutTemplateAction(input: {
  name: string;
  category: WorkoutCategory;
  defaultPoints: number;
  defaultDurationMinutes?: number | null;
  scheduledDaysOfWeek?: number[] | null;
  notes?: string | null;
  exercises?: Array<{
    name: string;
    exerciseType: ExerciseType;
    targetSets?: number | null;
    targetReps?: string | null;
  }>;
}) {
  const session = await requireSessionForAction();
  const parsed = templateSchema.parse(input);

  const created = await db.transaction(async (tx) => {
    const [template] = await tx
      .insert(workoutTemplates)
      .values({
        userId: session.user.id,
        name: parsed.name,
        category: parsed.category,
        defaultPoints: parsed.defaultPoints,
        defaultDurationMinutes: parsed.defaultDurationMinutes ?? null,
        scheduledDaysOfWeek:
          parsed.scheduledDaysOfWeek && parsed.scheduledDaysOfWeek.length > 0
            ? parsed.scheduledDaysOfWeek
            : null,
        notes: parsed.notes || null,
      })
      .returning();

    if (parsed.exercises && parsed.exercises.length > 0) {
      await tx.insert(workoutTemplateExercises).values(
        parsed.exercises.map((ex, idx) => ({
          templateId: template.id,
          name: ex.name,
          exerciseType: ex.exerciseType,
          targetSets: ex.targetSets ?? null,
          targetReps: ex.targetReps || null,
          sortOrder: idx,
        }))
      );
    }

    return template;
  });

  revalidatePath("/dashboard");
  revalidatePath("/personal/workouts");
  return { success: true as const, template: created };
}

export async function updateWorkoutTemplateAction(input: {
  templateId: string;
  name: string;
  category: WorkoutCategory;
  defaultPoints: number;
  defaultDurationMinutes?: number | null;
  scheduledDaysOfWeek?: number[] | null;
  notes?: string | null;
  exercises?: Array<{
    name: string;
    exerciseType: ExerciseType;
    targetSets?: number | null;
    targetReps?: string | null;
  }>;
}) {
  const session = await requireSessionForAction();
  const parsed = templateSchema.parse(input);

  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: workoutTemplates.id })
      .from(workoutTemplates)
      .where(
        and(
          eq(workoutTemplates.id, input.templateId),
          eq(workoutTemplates.userId, session.user.id)
        )
      )
      .limit(1);

    if (!existing) {
      throw new Error("Workout template not found.");
    }

    await tx
      .update(workoutTemplates)
      .set({
        name: parsed.name,
        category: parsed.category,
        defaultPoints: parsed.defaultPoints,
        defaultDurationMinutes: parsed.defaultDurationMinutes ?? null,
        scheduledDaysOfWeek:
          parsed.scheduledDaysOfWeek && parsed.scheduledDaysOfWeek.length > 0
            ? parsed.scheduledDaysOfWeek
            : null,
        notes: parsed.notes || null,
        updatedAt: new Date(),
      })
      .where(eq(workoutTemplates.id, existing.id));

    if (parsed.exercises !== undefined) {
      await tx
        .delete(workoutTemplateExercises)
        .where(eq(workoutTemplateExercises.templateId, existing.id));

      if (parsed.exercises.length > 0) {
        await tx.insert(workoutTemplateExercises).values(
          parsed.exercises.map((ex, idx) => ({
            templateId: existing.id,
            name: ex.name,
            exerciseType: ex.exerciseType,
            targetSets: ex.targetSets ?? null,
            targetReps: ex.targetReps || null,
            sortOrder: idx,
          }))
        );
      }
    }
  });

  revalidatePath("/dashboard");
  revalidatePath("/personal/workouts");
  return { success: true as const };
}

export async function deleteWorkoutTemplateAction(templateId: string) {
  const session = await requireSessionForAction();

  await db
    .delete(workoutTemplates)
    .where(
      and(
        eq(workoutTemplates.id, templateId),
        eq(workoutTemplates.userId, session.user.id)
      )
    );

  revalidatePath("/dashboard");
  revalidatePath("/personal/workouts");
  return { success: true as const };
}

export async function quickLogActivityAction(input: {
  templateId?: string | null;
  title: string;
  category: WorkoutCategory;
  date?: string;
  points: number;
  durationMinutes?: number | null;
  notes?: string | null;
}) {
  const session = await requireSessionForAction();
  const parsed = quickLogSchema.parse(input);

  const [logged] = await db
    .insert(workoutSessions)
    .values({
      userId: session.user.id,
      templateId: parsed.templateId || null,
      title: parsed.title,
      category: parsed.category,
      date: parsed.date || getTodayDateString(),
      points: parsed.points,
      durationMinutes: parsed.durationMinutes ?? null,
      notes: parsed.notes || null,
    })
    .returning();

  revalidatePath("/dashboard");
  revalidatePath("/personal/workouts");
  return { success: true as const, session: logged };
}

export async function logWorkoutSessionAction(input: {
  templateId?: string | null;
  title: string;
  category: WorkoutCategory;
  date: string;
  points: number;
  durationMinutes?: number | null;
  notes?: string | null;
  unit: WeightUnit;
  sets: Array<{
    exerciseName: string;
    exerciseType: ExerciseType;
    setNumber: number;
    reps?: number | null;
    weight?: number | null;
    durationMinutes?: number | null;
    distance?: number | null;
  }>;
}) {
  const session = await requireSessionForAction();
  const parsed = fullSessionSchema.parse(input);

  const created = await db.transaction(async (tx) => {
    const [loggedSession] = await tx
      .insert(workoutSessions)
      .values({
        userId: session.user.id,
        templateId: parsed.templateId || null,
        title: parsed.title,
        category: parsed.category,
        date: parsed.date,
        points: parsed.points,
        durationMinutes: parsed.durationMinutes ?? null,
        notes: parsed.notes || null,
      })
      .returning();

    if (parsed.sets.length > 0) {
      await tx.insert(workoutSets).values(
        parsed.sets.map((s) => ({
          sessionId: loggedSession.id,
          exerciseName: s.exerciseName,
          exerciseType: s.exerciseType,
          setNumber: s.setNumber,
          reps: s.reps ?? null,
          weightKg:
            s.weight != null
              ? Math.round(fromDisplayWeight(s.weight, parsed.unit) * 1000) /
                1000
              : null,
          durationSeconds:
            s.durationMinutes != null
              ? Math.round(s.durationMinutes * 60)
              : null,
          distanceKm:
            s.distance != null
              ? Math.round(fromDisplayDistance(s.distance, parsed.unit) * 1000) /
                1000
              : null,
        }))
      );
    }

    return loggedSession;
  });

  revalidatePath("/dashboard");
  revalidatePath("/personal/workouts");
  return { success: true as const, session: created };
}

export async function deleteWorkoutSessionAction(sessionId: string) {
  const session = await requireSessionForAction();

  await db
    .delete(workoutSessions)
    .where(
      and(
        eq(workoutSessions.id, sessionId),
        eq(workoutSessions.userId, session.user.id)
      )
    );

  revalidatePath("/dashboard");
  revalidatePath("/personal/workouts");
  return { success: true as const };
}
