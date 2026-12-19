import { asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  user,
  workoutSessions,
  workoutSets,
  workoutTemplateExercises,
  workoutTemplates,
} from "@/db/schema";
import { requireSession } from "@/lib/auth-guards";
import type { WeightUnit } from "@/lib/domain/units";
import { getTodayDateString } from "@/lib/utils";
import { WorkoutsClient } from "./workouts-client";

export default async function WorkoutsPage() {
  const session = await requireSession();
  const today = getTodayDateString();

  const [[profile], templateRows, sessionRows] = await Promise.all([
    db.select().from(user).where(eq(user.id, session.user.id)).limit(1),
    db
      .select()
      .from(workoutTemplates)
      .where(eq(workoutTemplates.userId, session.user.id))
      .orderBy(asc(workoutTemplates.name)),
    db
      .select()
      .from(workoutSessions)
      .where(eq(workoutSessions.userId, session.user.id))
      .orderBy(desc(workoutSessions.date), desc(workoutSessions.createdAt))
      .limit(200),
  ]);

  const templateIds = templateRows.map((t) => t.id);
  const sessionIds = sessionRows.map((s) => s.id);

  const [exerciseRows, setRows] = await Promise.all([
    templateIds.length > 0
      ? db
          .select()
          .from(workoutTemplateExercises)
          .where(inArray(workoutTemplateExercises.templateId, templateIds))
          .orderBy(asc(workoutTemplateExercises.sortOrder))
      : [],
    sessionIds.length > 0
      ? db
          .select()
          .from(workoutSets)
          .where(inArray(workoutSets.sessionId, sessionIds))
          .orderBy(asc(workoutSets.setNumber))
      : [],
  ]);

  const exercisesByTemplate = new Map<string, typeof exerciseRows>();
  for (const ex of exerciseRows) {
    const arr = exercisesByTemplate.get(ex.templateId) ?? [];
    arr.push(ex);
    exercisesByTemplate.set(ex.templateId, arr);
  }

  const setsBySession = new Map<string, typeof setRows>();
  const sessionDateMap = new Map(sessionRows.map((s) => [s.id, s.date]));
  for (const st of setRows) {
    const arr = setsBySession.get(st.sessionId) ?? [];
    arr.push(st);
    setsBySession.set(st.sessionId, arr);
  }

  const unit: WeightUnit = profile?.weightUnit === "lbs" ? "lbs" : "kg";
  const workoutMode = profile?.workoutMode === "full" ? "full" : "simple";

  return (
    <WorkoutsClient
      initialMode={workoutMode}
      initialDailyGoal={profile?.dailyActivityPointGoal ?? null}
      initialWeeklyGoal={profile?.weeklyActivityPointGoal ?? 15}
      unit={unit}
      today={today}
      templates={templateRows
        .filter((t) => !t.isArchived)
        .map((t) => ({
          id: t.id,
          name: t.name,
          category: t.category,
          defaultPoints: t.defaultPoints,
          defaultDurationMinutes: t.defaultDurationMinutes,
          scheduledDaysOfWeek: t.scheduledDaysOfWeek,
          notes: t.notes,
          exercises: (exercisesByTemplate.get(t.id) ?? []).map((ex) => ({
            id: ex.id,
            name: ex.name,
            exerciseType: ex.exerciseType,
            targetSets: ex.targetSets,
            targetReps: ex.targetReps,
          })),
        }))}
      sessions={sessionRows.map((s) => ({
        id: s.id,
        templateId: s.templateId,
        title: s.title,
        category: s.category,
        date: s.date,
        points: s.points,
        durationMinutes: s.durationMinutes,
        notes: s.notes,
        sets: (setsBySession.get(s.id) ?? []).map((st) => ({
          id: st.id,
          exerciseName: st.exerciseName,
          exerciseType: st.exerciseType,
          setNumber: st.setNumber,
          reps: st.reps,
          weightKg: st.weightKg,
          durationSeconds: st.durationSeconds,
          distanceKm: st.distanceKm,
        })),
      }))}
      allSets={setRows.map((st) => ({
        sessionDate: sessionDateMap.get(st.sessionId) ?? today,
        exerciseName: st.exerciseName,
        exerciseType: st.exerciseType,
        setNumber: st.setNumber,
        reps: st.reps,
        weightKg: st.weightKg,
        durationSeconds: st.durationSeconds,
        distanceKm: st.distanceKm,
      }))}
    />
  );
}
