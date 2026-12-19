import { format, parseISO, startOfWeek, subWeeks } from "date-fns";
import type { ExerciseType, WorkoutCategory } from "@/db/schema";

export interface ActivitySessionLite {
  date: string; // YYYY-MM-DD
  points: number;
}

export interface ActivitySummary {
  todayPoints: number;
  weekPoints: number;
  weekSessionCount: number;
  weeklyStreak: number;
  dailyGoal: number | null;
  weeklyGoal: number | null;
}

export interface LoggedSetWithDate {
  sessionDate: string; // YYYY-MM-DD
  exerciseName: string;
  exerciseType: ExerciseType;
  setNumber: number;
  reps: number | null;
  weightKg: number | null;
  durationSeconds: number | null;
  distanceKm: number | null;
}

export interface ExerciseProgressionPoint {
  date: string;
  maxWeightKg: number;
  bestEst1RmKg: number;
  totalVolumeKg: number;
}

export interface LastExercisePerformance {
  date: string;
  sets: Array<{
    setNumber: number;
    reps: number | null;
    weightKg: number | null;
    durationSeconds: number | null;
    distanceKm: number | null;
  }>;
}

export interface StarterActivityPreset {
  name: string;
  category: WorkoutCategory;
  defaultPoints: number;
  defaultDurationMinutes: number;
}

export const STARTER_ACTIVITY_PRESETS: StarterActivityPreset[] = [
  { name: "Walk", category: "walk", defaultPoints: 2, defaultDurationMinutes: 30 },
  { name: "Mobility & Stretch", category: "mobility", defaultPoints: 2, defaultDurationMinutes: 15 },
  { name: "Biking", category: "cardio", defaultPoints: 4, defaultDurationMinutes: 40 },
  { name: "Run", category: "cardio", defaultPoints: 4, defaultDurationMinutes: 30 },
  { name: "Padel", category: "sport", defaultPoints: 5, defaultDurationMinutes: 60 },
];

/**
 * Epley estimated 1-rep max formula: weight * (1 + reps / 30).
 */
export function estimateOneRepMax(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weightKg * 10) / 10;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

function getWeekKey(dateStr: string): string {
  const monday = startOfWeek(parseISO(dateStr), { weekStartsOn: 1 });
  return format(monday, "yyyy-MM-dd");
}

/**
 * Computes daily/weekly point totals and consecutive weekly streak.
 * If the current week has already hit the target, it counts toward the streak;
 * otherwise the streak starts counting from last week (so the user doesn't lose
 * their streak on Monday morning).
 */
export function computeActivitySummary(
  sessions: ActivitySessionLite[],
  today: string,
  dailyGoal: number | null | undefined,
  weeklyGoal: number | null | undefined
): ActivitySummary {
  const currentWeekStart = startOfWeek(parseISO(today), { weekStartsOn: 1 });
  const currentWeekKey = format(currentWeekStart, "yyyy-MM-dd");

  let todayPoints = 0;
  let weekPoints = 0;
  let weekSessionCount = 0;

  const pointsByWeek = new Map<string, number>();

  for (const s of sessions) {
    const wk = getWeekKey(s.date);
    pointsByWeek.set(wk, (pointsByWeek.get(wk) ?? 0) + s.points);

    if (s.date === today) {
      todayPoints += s.points;
    }
    if (wk === currentWeekKey) {
      weekPoints += s.points;
      weekSessionCount += 1;
    }
  }

  const threshold = weeklyGoal && weeklyGoal > 0 ? weeklyGoal : 1;
  let weeklyStreak = 0;

  const currentWeekMet = (pointsByWeek.get(currentWeekKey) ?? 0) >= threshold;
  let cursorWeek = currentWeekMet
    ? currentWeekStart
    : subWeeks(currentWeekStart, 1);

  for (let i = 0; i < 104; i++) {
    const key = format(cursorWeek, "yyyy-MM-dd");
    const pts = pointsByWeek.get(key) ?? 0;
    if (pts >= threshold) {
      weeklyStreak += 1;
      cursorWeek = subWeeks(cursorWeek, 1);
    } else {
      break;
    }
  }

  return {
    todayPoints,
    weekPoints,
    weekSessionCount,
    weeklyStreak,
    dailyGoal: dailyGoal ?? null,
    weeklyGoal: weeklyGoal ?? null,
  };
}

/**
 * Computes daily progression (max weight, best estimated 1RM, total volume)
 * for a given strength exercise name (case-insensitive).
 */
export function computeExerciseProgression(
  sets: LoggedSetWithDate[],
  exerciseName: string
): ExerciseProgressionPoint[] {
  const target = exerciseName.trim().toLowerCase();
  const byDate = new Map<
    string,
    { maxWeightKg: number; bestEst1RmKg: number; totalVolumeKg: number }
  >();

  for (const s of sets) {
    if (s.exerciseName.trim().toLowerCase() !== target) continue;
    if (s.weightKg == null || s.weightKg <= 0) continue;

    const reps = s.reps && s.reps > 0 ? s.reps : 1;
    const est1Rm = estimateOneRepMax(s.weightKg, reps);
    const volume = s.weightKg * reps;

    const prev = byDate.get(s.sessionDate);
    if (!prev) {
      byDate.set(s.sessionDate, {
        maxWeightKg: s.weightKg,
        bestEst1RmKg: est1Rm,
        totalVolumeKg: Math.round(volume * 10) / 10,
      });
    } else {
      prev.maxWeightKg = Math.max(prev.maxWeightKg, s.weightKg);
      prev.bestEst1RmKg = Math.max(prev.bestEst1RmKg, est1Rm);
      prev.totalVolumeKg = Math.round((prev.totalVolumeKg + volume) * 10) / 10;
    }
  }

  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, stats]) => ({
      date,
      ...stats,
    }));
}

/**
 * Returns the most recent session's sets for each exercise name (lowercased key).
 */
export function getLastExercisePerformance(
  sets: LoggedSetWithDate[]
): Record<string, LastExercisePerformance> {
  const result: Record<string, LastExercisePerformance> = {};

  for (const s of sets) {
    const key = s.exerciseName.trim().toLowerCase();
    const existing = result[key];

    if (!existing || s.sessionDate > existing.date) {
      result[key] = {
        date: s.sessionDate,
        sets: [
          {
            setNumber: s.setNumber,
            reps: s.reps,
            weightKg: s.weightKg,
            durationSeconds: s.durationSeconds,
            distanceKm: s.distanceKm,
          },
        ],
      };
    } else if (s.sessionDate === existing.date) {
      existing.sets.push({
        setNumber: s.setNumber,
        reps: s.reps,
        weightKg: s.weightKg,
        durationSeconds: s.durationSeconds,
        distanceKm: s.distanceKm,
      });
    }
  }

  for (const key of Object.keys(result)) {
    result[key].sets.sort((a, b) => a.setNumber - b.setNumber);
  }

  return result;
}
