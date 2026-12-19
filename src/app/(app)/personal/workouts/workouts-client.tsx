"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { addDays, format, parseISO, startOfWeek } from "date-fns";
import {
  Activity,
  Award,
  CalendarDays,
  CheckCircle2,
  Dumbbell,
  Flame,
  Footprints,
  HeartPulse,
  History,
  Pencil,
  Play,
  Plus,
  Settings2,
  Sparkles,
  Trash2,
  TrendingUp,
  Trophy,
} from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import {
  createWorkoutTemplateAction,
  deleteWorkoutSessionAction,
  deleteWorkoutTemplateAction,
  quickLogActivityAction,
  seedStarterActivitiesAction,
  updateWorkoutPreferencesAction,
  updateWorkoutTemplateAction,
} from "@/actions/workouts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { ExerciseType, WorkoutCategory, WorkoutMode } from "@/db/schema";
import {
  getDistanceUnit,
  toDisplayDistance,
  toDisplayWeight,
  type WeightUnit,
} from "@/lib/domain/units";
import {
  computeActivitySummary,
  computeExerciseProgression,
  getLastExercisePerformance,
  type LoggedSetWithDate,
} from "@/lib/domain/workouts";
import { cn } from "@/lib/utils";
import {
  WorkoutLoggerModal,
  type WorkoutTemplateItem,
} from "./workout-logger-modal";

export interface WorkoutSessionItem {
  id: string;
  templateId: string | null;
  title: string;
  category: WorkoutCategory;
  date: string;
  points: number;
  durationMinutes: number | null;
  notes: string | null;
  sets: Array<{
    id: string;
    exerciseName: string;
    exerciseType: ExerciseType;
    setNumber: number;
    reps: number | null;
    weightKg: number | null;
    durationSeconds: number | null;
    distanceKm: number | null;
  }>;
}

const WEEKDAYS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 0, label: "Sun" },
];

function CategoryIcon({
  category,
  className = "h-4 w-4",
}: {
  category: WorkoutCategory;
  className?: string;
}) {
  switch (category) {
    case "strength":
      return <Dumbbell className={className} />;
    case "cardio":
      return <HeartPulse className={className} />;
    case "walk":
      return <Footprints className={className} />;
    case "sport":
      return <Trophy className={className} />;
    case "mobility":
      return <Sparkles className={className} />;
    default:
      return <Activity className={className} />;
  }
}

interface DraftTemplateExercise {
  name: string;
  exerciseType: ExerciseType;
  targetSets: string;
  targetReps: string;
}

export function WorkoutsClient({
  initialMode,
  initialDailyGoal,
  initialWeeklyGoal,
  unit,
  today,
  templates,
  sessions,
  allSets,
}: {
  initialMode: WorkoutMode;
  initialDailyGoal: number | null;
  initialWeeklyGoal: number | null;
  unit: WeightUnit;
  today: string;
  templates: WorkoutTemplateItem[];
  sessions: WorkoutSessionItem[];
  allSets: LoggedSetWithDate[];
}) {
  const router = useRouter();
  const distUnit = getDistanceUnit(unit);

  const [mode, setMode] = React.useState<WorkoutMode>(initialMode);
  const [dailyGoal, setDailyGoal] = React.useState<number | null>(
    initialDailyGoal
  );
  const [weeklyGoal, setWeeklyGoal] = React.useState<number | null>(
    initialWeeklyGoal
  );
  const [fullTab, setFullTab] = React.useState<
    "overview" | "routines" | "progression" | "history"
  >("overview");

  // Modals
  const [goalsModalOpen, setGoalsModalOpen] = React.useState(false);
  const [dailyGoalInput, setDailyGoalInput] = React.useState(
    initialDailyGoal != null ? String(initialDailyGoal) : ""
  );
  const [weeklyGoalInput, setWeeklyGoalInput] = React.useState(
    initialWeeklyGoal != null ? String(initialWeeklyGoal) : ""
  );

  const [customLogOpen, setCustomLogOpen] = React.useState(false);
  const [customTitle, setCustomTitle] = React.useState("");
  const [customCategory, setCustomCategory] =
    React.useState<WorkoutCategory>("walk");
  const [customPoints, setCustomPoints] = React.useState("2");
  const [customDuration, setCustomDuration] = React.useState("");
  const [customDate, setCustomDate] = React.useState(today);
  const [customNotes, setCustomNotes] = React.useState("");

  // Template / Routine create/edit modal
  const [templateModalOpen, setTemplateModalOpen] = React.useState(false);
  const [editingTemplate, setEditingTemplate] =
    React.useState<WorkoutTemplateItem | null>(null);
  const [tplName, setTplName] = React.useState("");
  const [tplCategory, setTplCategory] =
    React.useState<WorkoutCategory>("walk");
  const [tplPoints, setTplPoints] = React.useState("2");
  const [tplDuration, setTplDuration] = React.useState("");
  const [tplDays, setTplDays] = React.useState<number[]>([]);
  const [tplNotes, setTplNotes] = React.useState("");
  const [tplExercises, setTplExercises] = React.useState<
    DraftTemplateExercise[]
  >([]);

  // Full workout logger modal
  const [loggerOpen, setLoggerOpen] = React.useState(false);
  const [loggerTemplate, setLoggerTemplate] =
    React.useState<WorkoutTemplateItem | null>(null);

  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  // Domain computations
  const summary = React.useMemo(
    () => computeActivitySummary(sessions, today, dailyGoal, weeklyGoal),
    [sessions, today, dailyGoal, weeklyGoal]
  );

  const lastPerformance = React.useMemo(
    () => getLastExercisePerformance(allSets),
    [allSets]
  );

  const strengthExerciseNames = React.useMemo(() => {
    const names = new Map<string, string>();
    for (const s of allSets) {
      if (s.weightKg != null && s.weightKg > 0) {
        const key = s.exerciseName.trim().toLowerCase();
        if (!names.has(key)) names.set(key, s.exerciseName.trim());
      }
    }
    return Array.from(names.values()).sort((a, b) => a.localeCompare(b));
  }, [allSets]);

  const [selectedExercise, setSelectedExercise] = React.useState(
    strengthExerciseNames[0] ?? ""
  );

  React.useEffect(() => {
    if (!selectedExercise && strengthExerciseNames.length > 0) {
      setSelectedExercise(strengthExerciseNames[0]);
    }
  }, [strengthExerciseNames, selectedExercise]);

  const progressionData = React.useMemo(() => {
    if (!selectedExercise) return [];
    return computeExerciseProgression(allSets, selectedExercise).map((p) => ({
      date: p.date,
      label: p.date.slice(5),
      maxWeight: toDisplayWeight(p.maxWeightKg, unit),
      est1Rm: toDisplayWeight(p.bestEst1RmKg, unit),
    }));
  }, [allSets, selectedExercise, unit]);

  // Current week Mon-Sun grid
  const weekStart = startOfWeek(parseISO(today), { weekStartsOn: 1 });
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(weekStart, i);
    const dateStr = format(d, "yyyy-MM-dd");
    const dow = d.getDay();
    return {
      date: dateStr,
      dow,
      dayLabel: format(d, "EEE"),
      dateLabel: format(d, "MMM d"),
      scheduled: templates.filter((t) =>
        (t.scheduledDaysOfWeek ?? []).includes(dow)
      ),
      logged: sessions.filter((s) => s.date === dateStr),
    };
  });

  async function handleModeSwitch(nextMode: WorkoutMode) {
    if (nextMode === mode) return;
    setMode(nextMode);
    try {
      await updateWorkoutPreferencesAction({
        workoutMode: nextMode,
        dailyActivityPointGoal: dailyGoal,
        weeklyActivityPointGoal: weeklyGoal,
      });
      toast.success(
        nextMode === "simple"
          ? "Switched to Simple (Activity Points) mode"
          : "Switched to Full (Strength & Routines) mode"
      );
      router.refresh();
    } catch {
      toast.error("Could not save mode preference.");
    }
  }

  async function handleSaveGoals(e: React.FormEvent) {
    e.preventDefault();
    const dGoal = dailyGoalInput.trim() ? parseInt(dailyGoalInput, 10) : null;
    const wGoal = weeklyGoalInput.trim() ? parseInt(weeklyGoalInput, 10) : null;
    setSaving(true);
    try {
      await updateWorkoutPreferencesAction({
        workoutMode: mode,
        dailyActivityPointGoal: dGoal && dGoal > 0 ? dGoal : null,
        weeklyActivityPointGoal: wGoal && wGoal > 0 ? wGoal : null,
      });
      setDailyGoal(dGoal && dGoal > 0 ? dGoal : null);
      setWeeklyGoal(wGoal && wGoal > 0 ? wGoal : null);
      toast.success("Activity point goals updated!");
      setGoalsModalOpen(false);
      router.refresh();
    } catch {
      toast.error("Could not update goals.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSeedStarters() {
    setBusyId("seed");
    try {
      await seedStarterActivitiesAction();
      toast.success("Starter activities added!");
      router.refresh();
    } catch {
      toast.error("Could not add starter activities.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleQuickLog(preset: WorkoutTemplateItem) {
    setBusyId(preset.id);
    try {
      await quickLogActivityAction({
        templateId: preset.id,
        title: preset.name,
        category: preset.category,
        date: today,
        points: preset.defaultPoints,
        durationMinutes: preset.defaultDurationMinutes,
      });
      toast.success(`Logged ${preset.name} (+${preset.defaultPoints} pts)!`);
      router.refresh();
    } catch {
      toast.error("Could not log activity.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleCustomLog(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const pts = Math.max(0, parseInt(customPoints || "0", 10) || 0);
      const dur = customDuration.trim() ? parseInt(customDuration, 10) : null;
      await quickLogActivityAction({
        title: customTitle,
        category: customCategory,
        date: customDate,
        points: pts,
        durationMinutes: dur && !Number.isNaN(dur) ? dur : null,
        notes: customNotes.trim() || null,
      });
      toast.success(`Logged "${customTitle}" (+${pts} pts)!`);
      setCustomTitle("");
      setCustomNotes("");
      setCustomLogOpen(false);
      router.refresh();
    } catch {
      toast.error("Could not log activity.");
    } finally {
      setSaving(false);
    }
  }

  function openCreateTemplate() {
    setEditingTemplate(null);
    setTplName("");
    setTplCategory(mode === "full" ? "strength" : "walk");
    setTplPoints(mode === "full" ? "5" : "2");
    setTplDuration(mode === "full" ? "45" : "30");
    setTplDays([]);
    setTplNotes("");
    setTplExercises([]);
    setTemplateModalOpen(true);
  }

  function openEditTemplate(tpl: WorkoutTemplateItem) {
    setEditingTemplate(tpl);
    setTplName(tpl.name);
    setTplCategory(tpl.category);
    setTplPoints(String(tpl.defaultPoints));
    setTplDuration(
      tpl.defaultDurationMinutes != null
        ? String(tpl.defaultDurationMinutes)
        : ""
    );
    setTplDays(tpl.scheduledDaysOfWeek ?? []);
    setTplNotes(tpl.notes ?? "");
    setTplExercises(
      tpl.exercises.map((ex) => ({
        name: ex.name,
        exerciseType: ex.exerciseType,
        targetSets: ex.targetSets != null ? String(ex.targetSets) : "",
        targetReps: ex.targetReps ?? "",
      }))
    );
    setTemplateModalOpen(true);
  }

  function toggleTplDay(day: number) {
    setTplDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  }

  async function handleSaveTemplate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const pts = Math.max(0, parseInt(tplPoints || "0", 10) || 0);
      const dur = tplDuration.trim() ? parseInt(tplDuration, 10) : null;
      const exercisesPayload = tplExercises
        .filter((ex) => ex.name.trim())
        .map((ex) => ({
          name: ex.name.trim(),
          exerciseType: ex.exerciseType,
          targetSets: ex.targetSets.trim()
            ? parseInt(ex.targetSets, 10)
            : null,
          targetReps: ex.targetReps.trim() || null,
        }));

      const payload = {
        name: tplName,
        category: tplCategory,
        defaultPoints: pts,
        defaultDurationMinutes: dur && !Number.isNaN(dur) ? dur : null,
        scheduledDaysOfWeek: tplDays.length > 0 ? tplDays : null,
        notes: tplNotes.trim() || null,
        exercises: exercisesPayload,
      };

      if (editingTemplate) {
        await updateWorkoutTemplateAction({
          ...payload,
          templateId: editingTemplate.id,
        });
        toast.success("Updated!");
      } else {
        await createWorkoutTemplateAction(payload);
        toast.success("Saved!");
      }
      setTemplateModalOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteTemplate(tpl: WorkoutTemplateItem) {
    if (!confirm(`Delete "${tpl.name}"?`)) return;
    try {
      await deleteWorkoutTemplateAction(tpl.id);
      toast.success("Deleted");
      router.refresh();
    } catch {
      toast.error("Could not delete.");
    }
  }

  async function handleDeleteSession(session: WorkoutSessionItem) {
    if (!confirm(`Delete "${session.title}" (${session.date})?`)) return;
    try {
      await deleteWorkoutSessionAction(session.id);
      toast.success("Activity removed");
      router.refresh();
    } catch {
      toast.error("Could not delete activity.");
    }
  }

  function openLogger(tpl: WorkoutTemplateItem | null) {
    setLoggerTemplate(tpl);
    setLoggerOpen(true);
  }

  const weekPct =
    weeklyGoal && weeklyGoal > 0
      ? Math.min(100, Math.round((summary.weekPoints / weeklyGoal) * 100))
      : null;

  const dailyPct =
    dailyGoal && dailyGoal > 0
      ? Math.min(100, Math.round((summary.todayPoints / dailyGoal) * 100))
      : null;

  return (
    <div className="space-y-6">
      {/* Header + Mode Switch */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Personal
          </p>
          <h1 className="text-2xl font-bold tracking-tight">
            Activity &amp; Workouts
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Simple / Full Mode Switch */}
          <div className="inline-flex rounded-lg border border-border bg-card p-0.5">
            <button
              type="button"
              onClick={() => handleModeSwitch("simple")}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                mode === "simple"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Simple Points
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch("full")}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                mode === "full"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Full Workouts
            </button>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setGoalsModalOpen(true)}
          >
            <Settings2 className="h-4 w-4" />
            Goals
          </Button>
        </div>
      </div>

      {/* KPI / Progress Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Today&apos;s Points</CardDescription>
            <CardTitle className="text-2xl">
              {summary.todayPoints}
              {dailyGoal ? (
                <span className="text-sm font-normal text-muted-foreground">
                  {" "}
                  / {dailyGoal} pts
                </span>
              ) : (
                <span className="text-sm font-normal text-muted-foreground">
                  {" "}
                  pts
                </span>
              )}
            </CardTitle>
          </CardHeader>
          {dailyPct != null && (
            <CardContent className="pt-0">
              <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${dailyPct}%` }}
                />
              </div>
            </CardContent>
          )}
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>This Week</CardDescription>
            <CardTitle className="text-2xl">
              {summary.weekPoints}
              {weeklyGoal ? (
                <span className="text-sm font-normal text-muted-foreground">
                  {" "}
                  / {weeklyGoal} pts
                </span>
              ) : (
                <span className="text-sm font-normal text-muted-foreground">
                  {" "}
                  pts
                </span>
              )}
            </CardTitle>
          </CardHeader>
          {weekPct != null && (
            <CardContent className="pt-0">
              <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${weekPct}%` }}
                />
              </div>
            </CardContent>
          )}
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1">
              <Flame className="h-3.5 w-3.5 text-primary" />
              Weekly Streak
            </CardDescription>
            <CardTitle className="text-2xl">
              {summary.weeklyStreak}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                {summary.weeklyStreak === 1 ? "week" : "weeks"}
              </span>
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1">
              <Award className="h-3.5 w-3.5 text-primary" />
              Sessions This Week
            </CardDescription>
            <CardTitle className="text-2xl">
              {summary.weekSessionCount}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* SIMPLE MODE */}
      {mode === "simple" ? (
        <div className="space-y-6">
          {/* 1-Tap Quick Log Presets */}
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" />
                  Quick Log Activity
                </CardTitle>
                <CardDescription>
                  Tap an activity to log it immediately and earn points toward
                  your goal.
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCustomLogOpen(true)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Custom
                </Button>
                <Button size="sm" onClick={openCreateTemplate}>
                  <Plus className="h-3.5 w-3.5" />
                  New Preset
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {templates.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-8 text-center">
                  <Sparkles className="mx-auto mb-2 h-8 w-8 text-primary/70" />
                  <p className="font-medium">Start with 1-tap activities</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Load starter activities (Walk, Mobility, Biking, Run, Padel)
                    or create your own with custom point values.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <Button
                      onClick={handleSeedStarters}
                      disabled={busyId === "seed"}
                    >
                      {busyId === "seed"
                        ? "Adding..."
                        : "Add Starter Activities"}
                    </Button>
                    <Button variant="outline" onClick={openCreateTemplate}>
                      Create Custom Preset
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {templates.map((tpl) => (
                    <div
                      key={tpl.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background p-3.5 transition-colors hover:border-primary/60"
                    >
                      <button
                        type="button"
                        disabled={busyId === tpl.id}
                        onClick={() => handleQuickLog(tpl)}
                        className="flex flex-1 items-center gap-3 text-left cursor-pointer disabled:opacity-50"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                          <CategoryIcon category={tpl.category} />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{tpl.name}</p>
                          <p className="text-xs text-muted-foreground">
                            +{tpl.defaultPoints} pts
                            {tpl.defaultDurationMinutes
                              ? ` • ${tpl.defaultDurationMinutes} min`
                              : ""}
                          </p>
                        </div>
                      </button>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditTemplate(tpl)}
                          title="Edit preset"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteTemplate(tpl)}
                          title="Delete preset"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Weekly Schedule Strip */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-primary" />
                This Week&apos;s Activity
              </CardTitle>
              <CardDescription>
                Scheduled plans and logged points from Monday to Sunday
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-7">
                {weekDays.map((day) => {
                  const isToday = day.date === today;
                  const dayPts = day.logged.reduce((a, b) => a + b.points, 0);
                  return (
                    <div
                      key={day.date}
                      className={cn(
                        "flex min-h-[120px] flex-col justify-between rounded-lg border p-3 text-xs",
                        isToday
                          ? "border-primary bg-accent/35"
                          : "border-border bg-background"
                      )}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold uppercase text-muted-foreground">
                            {day.dayLabel}
                          </span>
                          <span className="text-muted-foreground">
                            {day.dateLabel}
                          </span>
                        </div>
                        {day.logged.map((s) => (
                          <div
                            key={s.id}
                            className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium"
                          >
                            <CheckCircle2 className="h-3 w-3 shrink-0" />
                            <span className="truncate">{s.title}</span>
                          </div>
                        ))}
                        {day.scheduled
                          .filter(
                            (sch) =>
                              !day.logged.some((l) => l.templateId === sch.id)
                          )
                          .map((sch) => (
                            <div
                              key={sch.id}
                              className="truncate text-muted-foreground"
                            >
                              • {sch.name}
                            </div>
                          ))}
                      </div>
                      {dayPts > 0 && (
                        <div className="mt-2 border-t border-border/60 pt-1.5 font-semibold text-primary">
                          +{dayPts} pts
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Recent Log */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
            </CardHeader>
            <CardContent>
              {sessions.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No activities logged yet. Tap any preset above to get started!
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {sessions.slice(0, 20).map((s) => (
                    <li
                      key={s.id}
                      className="flex items-center justify-between gap-3 py-2.5 text-sm"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <CategoryIcon
                          category={s.category}
                          className="h-4 w-4 shrink-0 text-primary"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{s.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {s.date}
                            {s.durationMinutes
                              ? ` • ${s.durationMinutes} min`
                              : ""}
                            {s.notes ? ` • ${s.notes}` : ""}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant="success">+{s.points} pts</Badge>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteSession(s)}
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        /* FULL MODE */
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
            <div className="flex flex-wrap gap-2">
              {[
                { id: "overview", label: "Schedule", icon: CalendarDays },
                { id: "routines", label: "Routines & Presets", icon: Dumbbell },
                { id: "progression", label: "Progression", icon: TrendingUp },
                { id: "history", label: "History", icon: History },
              ].map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() =>
                    setFullTab(
                      id as "overview" | "routines" | "progression" | "history"
                    )
                  }
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer",
                    fullTab === id
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={openCreateTemplate}>
                <Plus className="h-4 w-4" />
                New Routine
              </Button>
              <Button size="sm" onClick={() => openLogger(null)}>
                <Play className="h-4 w-4" />
                Log Workout
              </Button>
            </div>
          </div>

          {fullTab === "overview" && (
            <div className="space-y-6">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
                {weekDays.map((day) => {
                  const isToday = day.date === today;
                  return (
                    <div
                      key={day.date}
                      className={cn(
                        "flex min-h-[150px] flex-col justify-between rounded-xl border p-3 text-xs",
                        isToday
                          ? "border-primary bg-accent/35 ring-1 ring-primary/25"
                          : "border-border bg-card"
                      )}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold uppercase text-muted-foreground">
                            {day.dayLabel}
                          </span>
                          <span className="text-muted-foreground">
                            {day.dateLabel}
                          </span>
                        </div>

                        {day.logged.map((s) => (
                          <div
                            key={s.id}
                            className="flex items-center gap-1 rounded bg-emerald-500/10 px-1.5 py-1 font-medium text-emerald-700 dark:text-emerald-400"
                          >
                            <CheckCircle2 className="h-3 w-3 shrink-0" />
                            <span className="truncate">{s.title}</span>
                          </div>
                        ))}

                        {day.scheduled
                          .filter(
                            (sch) =>
                              !day.logged.some((l) => l.templateId === sch.id)
                          )
                          .map((sch) => (
                            <button
                              key={sch.id}
                              type="button"
                              onClick={() => openLogger(sch)}
                              className="flex w-full items-center justify-between rounded border border-border bg-background px-2 py-1.5 text-left font-medium hover:border-primary cursor-pointer"
                            >
                              <span className="truncate">{sch.name}</span>
                              <Play className="h-3 w-3 shrink-0 text-primary" />
                            </button>
                          ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {templates.length > 0 && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle>Quick Start a Routine</CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-wrap gap-2">
                    {templates.map((tpl) => (
                      <Button
                        key={tpl.id}
                        variant="outline"
                        size="sm"
                        onClick={() => openLogger(tpl)}
                      >
                        <Play className="h-3.5 w-3.5 text-primary" />
                        {tpl.name}
                      </Button>
                    ))}
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {fullTab === "routines" && (
            <div>
              {templates.length === 0 ? (
                <Card className="border-dashed">
                  <CardContent className="py-12 text-center">
                    <Dumbbell className="mx-auto mb-3 h-9 w-9 text-muted-foreground/60" />
                    <p className="font-medium">No routines yet</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Build a strength routine (like Push Day or Full Body) or
                      add quick cardio presets.
                    </p>
                    <Button className="mt-4" onClick={openCreateTemplate}>
                      <Plus className="h-4 w-4" />
                      Create First Routine
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {templates.map((tpl) => (
                    <Card key={tpl.id} className="flex flex-col justify-between">
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between gap-2">
                          <CardTitle className="flex items-center gap-2">
                            <CategoryIcon
                              category={tpl.category}
                              className="h-4 w-4 text-primary"
                            />
                            {tpl.name}
                          </CardTitle>
                          <div className="flex gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditTemplate(tpl)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteTemplate(tpl)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-destructive" />
                            </Button>
                          </div>
                        </div>
                        <CardDescription>
                          +{tpl.defaultPoints} pts
                          {tpl.scheduledDaysOfWeek &&
                            tpl.scheduledDaysOfWeek.length > 0 &&
                            ` • ${tpl.scheduledDaysOfWeek
                              .map(
                                (d) =>
                                  WEEKDAYS.find((w) => w.value === d)?.label
                              )
                              .filter(Boolean)
                              .join(", ")}`}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        {tpl.exercises.length > 0 && (
                          <ul className="space-y-1 text-xs text-muted-foreground">
                            {tpl.exercises.map((ex) => (
                              <li key={ex.id} className="truncate">
                                • {ex.name}
                                {ex.targetSets || ex.targetReps
                                  ? ` (${ex.targetSets ?? "?"}×${ex.targetReps ?? "?"})`
                                  : ""}
                              </li>
                            ))}
                          </ul>
                        )}
                        <Button
                          size="sm"
                          className="w-full"
                          onClick={() => openLogger(tpl)}
                        >
                          <Play className="h-3.5 w-3.5" />
                          Start &amp; Log
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

          {fullTab === "progression" && (
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>Exercise Progression ({unit})</CardTitle>
                  <CardDescription>
                    Max working weight and estimated 1-rep max (Epley) over time
                  </CardDescription>
                </div>
                {strengthExerciseNames.length > 0 && (
                  <Select
                    value={selectedExercise}
                    onChange={(e) => setSelectedExercise(e.target.value)}
                    className="w-56"
                  >
                    {strengthExerciseNames.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </Select>
                )}
              </CardHeader>
              <CardContent>
                {progressionData.length === 0 ? (
                  <div className="flex h-64 flex-col items-center justify-center rounded-lg border border-dashed border-border text-center text-sm text-muted-foreground">
                    <TrendingUp className="mb-2 h-8 w-8 opacity-50" />
                    Log weighted strength sets to see your progression curve.
                  </div>
                ) : (
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={progressionData}
                        margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 12 }}
                          stroke="currentColor"
                          opacity={0.6}
                        />
                        <YAxis
                          domain={["auto", "auto"]}
                          tick={{ fontSize: 12 }}
                          stroke="currentColor"
                          opacity={0.6}
                          width={48}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "var(--card)",
                            borderColor: "var(--border)",
                            borderRadius: "0.5rem",
                            fontSize: "12px",
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: "12px" }} />
                        <Line
                          type="monotone"
                          dataKey="maxWeight"
                          name={`Max Weight (${unit})`}
                          stroke="#3b82f6"
                          strokeWidth={2}
                          dot={{ r: 3 }}
                        />
                        <Line
                          type="monotone"
                          dataKey="est1Rm"
                          name={`Est. 1RM (${unit})`}
                          stroke="#d97706"
                          strokeWidth={2.5}
                          dot={{ r: 3 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {fullTab === "history" && (
            <div className="space-y-3">
              {sessions.length === 0 ? (
                <Card className="border-dashed">
                  <CardContent className="py-10 text-center text-sm text-muted-foreground">
                    No workouts logged yet.
                  </CardContent>
                </Card>
              ) : (
                sessions.map((s) => {
                  const grouped = new Map<string, typeof s.sets>();
                  for (const set of s.sets) {
                    const arr = grouped.get(set.exerciseName) ?? [];
                    arr.push(set);
                    grouped.set(set.exerciseName, arr);
                  }
                  return (
                    <Card key={s.id}>
                      <CardHeader className="pb-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <CardTitle className="flex items-center gap-2 text-base">
                              <CategoryIcon
                                category={s.category}
                                className="h-4 w-4 text-primary"
                              />
                              {s.title}
                            </CardTitle>
                            <CardDescription>
                              {s.date}
                              {s.durationMinutes
                                ? ` • ${s.durationMinutes} min`
                                : ""}
                              {s.notes ? ` • ${s.notes}` : ""}
                            </CardDescription>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant="success">+{s.points} pts</Badge>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteSession(s)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </div>
                      </CardHeader>
                      {grouped.size > 0 && (
                        <CardContent className="pt-2">
                          <div className="space-y-1.5 text-xs">
                            {Array.from(grouped.entries()).map(
                              ([exName, exSets]) => (
                                <div
                                  key={exName}
                                  className="flex flex-wrap items-baseline gap-2"
                                >
                                  <span className="font-semibold">
                                    {exName}:
                                  </span>
                                  <span className="text-muted-foreground">
                                    {exSets
                                      .map((st) => {
                                        if (st.exerciseType === "strength") {
                                          const w =
                                            st.weightKg != null
                                              ? `${toDisplayWeight(st.weightKg, unit)}${unit}`
                                              : "";
                                          const r =
                                            st.reps != null
                                              ? `×${st.reps}`
                                              : "";
                                          return `${w}${r}`;
                                        }
                                        if (st.exerciseType === "cardio") {
                                          const parts = [];
                                          if (st.durationSeconds != null)
                                            parts.push(
                                              `${Math.round(st.durationSeconds / 60)}m`
                                            );
                                          if (st.distanceKm != null)
                                            parts.push(
                                              `${toDisplayDistance(st.distanceKm, unit)}${distUnit}`
                                            );
                                          return parts.join(" / ");
                                        }
                                        const parts = [];
                                        if (st.reps != null)
                                          parts.push(`${st.reps} reps`);
                                        if (st.durationSeconds != null)
                                          parts.push(
                                            `${Math.round(st.durationSeconds / 60)}m`
                                          );
                                        return parts.join(" ");
                                      })
                                      .join(", ")}
                                  </span>
                                </div>
                              )
                            )}
                          </div>
                        </CardContent>
                      )}
                    </Card>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {/* Goals Modal */}
      <Modal
        open={goalsModalOpen}
        onClose={() => setGoalsModalOpen(false)}
        title="Activity Point Goals"
        description="Set gentle daily and/or weekly point targets to track your streak."
      >
        <form onSubmit={handleSaveGoals} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="g-daily">Daily Point Goal (optional)</Label>
            <Input
              id="g-daily"
              type="number"
              min={1}
              max={100}
              placeholder="e.g., 3"
              value={dailyGoalInput}
              onChange={(e) => setDailyGoalInput(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="g-weekly">Weekly Point Goal (optional)</Label>
            <Input
              id="g-weekly"
              type="number"
              min={1}
              max={500}
              placeholder="e.g., 15"
              value={weeklyGoalInput}
              onChange={(e) => setWeeklyGoalInput(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setGoalsModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Goals"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Custom Activity Modal */}
      <Modal
        open={customLogOpen}
        onClose={() => setCustomLogOpen(false)}
        title="Log Custom Activity"
      >
        <form onSubmit={handleCustomLog} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="ca-title">Activity</Label>
            <Input
              id="ca-title"
              required
              placeholder="e.g., Evening Walk, Padel Match, Yoga"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="ca-cat">Category</Label>
              <Select
                id="ca-cat"
                value={customCategory}
                onChange={(e) =>
                  setCustomCategory(e.target.value as WorkoutCategory)
                }
              >
                <option value="walk">Walk</option>
                <option value="mobility">Mobility</option>
                <option value="cardio">Cardio</option>
                <option value="sport">Sport</option>
                <option value="strength">Strength</option>
                <option value="other">Other</option>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="ca-pts">Points</Label>
              <Input
                id="ca-pts"
                type="number"
                min={0}
                max={100}
                value={customPoints}
                onChange={(e) => setCustomPoints(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ca-dur">Duration (min)</Label>
              <Input
                id="ca-dur"
                type="number"
                min={1}
                placeholder="30"
                value={customDuration}
                onChange={(e) => setCustomDuration(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="ca-date">Date</Label>
            <Input
              id="ca-date"
              type="date"
              value={customDate}
              onChange={(e) => setCustomDate(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ca-notes">Notes (optional)</Label>
            <Textarea
              id="ca-notes"
              value={customNotes}
              onChange={(e) => setCustomNotes(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCustomLogOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Logging..." : "Log Activity"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Preset / Routine Create & Edit Modal */}
      <Modal
        open={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
        title={
          editingTemplate
            ? `Edit ${editingTemplate.name}`
            : mode === "full"
              ? "New Workout Routine"
              : "New Activity Preset"
        }
        className="max-w-xl"
      >
        <form onSubmit={handleSaveTemplate} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="t-name">Name</Label>
            <Input
              id="t-name"
              required
              placeholder={
                mode === "full"
                  ? "e.g., Push Day, Full Body A"
                  : "e.g., Padel, Morning Walk, Stretching"
              }
              value={tplName}
              onChange={(e) => setTplName(e.target.value)}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="t-cat">Category</Label>
              <Select
                id="t-cat"
                value={tplCategory}
                onChange={(e) =>
                  setTplCategory(e.target.value as WorkoutCategory)
                }
              >
                <option value="walk">Walk</option>
                <option value="mobility">Mobility</option>
                <option value="cardio">Cardio</option>
                <option value="sport">Sport</option>
                <option value="strength">Strength</option>
                <option value="other">Other</option>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="t-pts">Default Points</Label>
              <Input
                id="t-pts"
                type="number"
                min={0}
                max={100}
                value={tplPoints}
                onChange={(e) => setTplPoints(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="t-dur">Duration (min)</Label>
              <Input
                id="t-dur"
                type="number"
                min={1}
                placeholder="Optional"
                value={tplDuration}
                onChange={(e) => setTplDuration(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Scheduled Days (optional)</Label>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS.map((d) => {
                const active = tplDays.includes(d.value);
                return (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() => toggleTplDay(d.value)}
                    className={cn(
                      "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:bg-secondary"
                    )}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Exercises Builder (always available in Full mode, or if template already has exercises) */}
          {(mode === "full" || tplExercises.length > 0) && (
            <div className="space-y-2.5 rounded-lg border border-border p-3">
              <div className="flex items-center justify-between">
                <Label>Exercises (optional)</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setTplExercises((prev) => [
                      ...prev,
                      {
                        name: "",
                        exerciseType: "strength",
                        targetSets: "3",
                        targetReps: "8-10",
                      },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Exercise
                </Button>
              </div>
              {tplExercises.map((ex, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 items-center gap-1.5"
                >
                  <Input
                    placeholder="Exercise name"
                    value={ex.name}
                    onChange={(e) =>
                      setTplExercises((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, name: e.target.value } : item
                        )
                      )
                    }
                    className="col-span-5 h-8 text-xs"
                  />
                  <Select
                    value={ex.exerciseType}
                    onChange={(e) =>
                      setTplExercises((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                exerciseType: e.target.value as ExerciseType,
                              }
                            : item
                        )
                      )
                    }
                    className="col-span-3 h-8 text-xs"
                  >
                    <option value="strength">Strength</option>
                    <option value="bodyweight">Bodyweight</option>
                    <option value="cardio">Cardio</option>
                  </Select>
                  <Input
                    type="number"
                    placeholder="Sets"
                    value={ex.targetSets}
                    onChange={(e) =>
                      setTplExercises((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, targetSets: e.target.value }
                            : item
                        )
                      )
                    }
                    className="col-span-1 h-8 px-1.5 text-xs"
                  />
                  <Input
                    placeholder="Reps"
                    value={ex.targetReps}
                    onChange={(e) =>
                      setTplExercises((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, targetReps: e.target.value }
                            : item
                        )
                      )
                    }
                    className="col-span-2 h-8 px-1.5 text-xs"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="col-span-1 h-8 w-8"
                    onClick={() =>
                      setTplExercises((prev) =>
                        prev.filter((_, i) => i !== idx)
                      )
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="t-notes">Notes (optional)</Label>
            <Textarea
              id="t-notes"
              value={tplNotes}
              onChange={(e) => setTplNotes(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setTemplateModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Full Set-by-Set Logger Modal */}
      <WorkoutLoggerModal
        open={loggerOpen}
        onClose={() => setLoggerOpen(false)}
        template={loggerTemplate}
        today={today}
        unit={unit}
        lastPerformance={lastPerformance}
      />
    </div>
  );
}
