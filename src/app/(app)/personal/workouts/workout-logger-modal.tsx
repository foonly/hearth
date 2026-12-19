"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { History, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { logWorkoutSessionAction } from "@/actions/workouts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { ExerciseType, WorkoutCategory } from "@/db/schema";
import {
  getDistanceUnit,
  toDisplayDistance,
  toDisplayWeight,
  type WeightUnit,
} from "@/lib/domain/units";
import type { LastExercisePerformance } from "@/lib/domain/workouts";

export interface TemplateExerciseItem {
  id: string;
  name: string;
  exerciseType: ExerciseType;
  targetSets: number | null;
  targetReps: string | null;
}

export interface WorkoutTemplateItem {
  id: string;
  name: string;
  category: WorkoutCategory;
  defaultPoints: number;
  defaultDurationMinutes: number | null;
  scheduledDaysOfWeek: number[] | null;
  notes: string | null;
  exercises: TemplateExerciseItem[];
}

interface DraftSetRow {
  reps: string;
  weight: string;
  durationMinutes: string;
  distance: string;
}

interface DraftExercise {
  name: string;
  exerciseType: ExerciseType;
  targetHint?: string;
  sets: DraftSetRow[];
}

function formatLastHint(
  perf: LastExercisePerformance | undefined,
  exerciseType: ExerciseType,
  unit: WeightUnit
): string | null {
  if (!perf || perf.sets.length === 0) return null;
  const distUnit = getDistanceUnit(unit);

  const summary = perf.sets
    .map((s) => {
      if (exerciseType === "strength") {
        const w =
          s.weightKg != null ? `${toDisplayWeight(s.weightKg, unit)}${unit}` : "";
        const r = s.reps != null ? `×${s.reps}` : "";
        return `${w}${r}`.trim();
      }
      if (exerciseType === "cardio") {
        const min =
          s.durationSeconds != null
            ? `${Math.round(s.durationSeconds / 60)}m`
            : "";
        const dist =
          s.distanceKm != null
            ? `${toDisplayDistance(s.distanceKm, unit)}${distUnit}`
            : "";
        return [min, dist].filter(Boolean).join(" / ");
      }
      const parts = [];
      if (s.reps != null) parts.push(`${s.reps} reps`);
      if (s.durationSeconds != null)
        parts.push(`${Math.round(s.durationSeconds / 60)}m`);
      return parts.join(" ");
    })
    .filter(Boolean)
    .join(", ");

  if (!summary) return null;
  return `Last (${perf.date}): ${summary}`;
}

export function WorkoutLoggerModal({
  open,
  onClose,
  template,
  today,
  unit,
  lastPerformance,
}: {
  open: boolean;
  onClose: () => void;
  template: WorkoutTemplateItem | null;
  today: string;
  unit: WeightUnit;
  lastPerformance: Record<string, LastExercisePerformance>;
}) {
  const router = useRouter();
  const distUnit = getDistanceUnit(unit);

  const [title, setTitle] = React.useState("");
  const [category, setCategory] = React.useState<WorkoutCategory>("strength");
  const [date, setDate] = React.useState(today);
  const [points, setPoints] = React.useState("4");
  const [durationMinutes, setDurationMinutes] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [exercises, setExercises] = React.useState<DraftExercise[]>([]);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setDate(today);
    setNotes("");
    if (template) {
      setTitle(template.name);
      setCategory(template.category);
      setPoints(String(template.defaultPoints));
      setDurationMinutes(
        template.defaultDurationMinutes != null
          ? String(template.defaultDurationMinutes)
          : ""
      );
      if (template.exercises.length > 0) {
        setExercises(
          template.exercises.map((ex) => {
            const setCount = Math.max(1, ex.targetSets ?? 3);
            const prev = lastPerformance[ex.name.trim().toLowerCase()];
            return {
              name: ex.name,
              exerciseType: ex.exerciseType,
              targetHint:
                ex.targetSets || ex.targetReps
                  ? `Target: ${ex.targetSets ?? "?"} × ${ex.targetReps ?? "?"}`
                  : undefined,
              sets: Array.from({ length: setCount }, (_, idx) => {
                const prevSet = prev?.sets[idx];
                return {
                  reps: prevSet?.reps != null ? String(prevSet.reps) : "",
                  weight:
                    prevSet?.weightKg != null
                      ? String(toDisplayWeight(prevSet.weightKg, unit))
                      : "",
                  durationMinutes:
                    prevSet?.durationSeconds != null
                      ? String(Math.round(prevSet.durationSeconds / 60))
                      : "",
                  distance:
                    prevSet?.distanceKm != null
                      ? String(toDisplayDistance(prevSet.distanceKm, unit))
                      : "",
                };
              }),
            };
          })
        );
      } else {
        setExercises([]);
      }
    } else {
      setTitle("");
      setCategory("strength");
      setPoints("4");
      setDurationMinutes("45");
      setExercises([
        {
          name: "",
          exerciseType: "strength",
          sets: [{ reps: "", weight: "", durationMinutes: "", distance: "" }],
        },
      ]);
    }
  }, [open, template, today, unit, lastPerformance]);

  function addExercise() {
    setExercises((prev) => [
      ...prev,
      {
        name: "",
        exerciseType: "strength",
        sets: [{ reps: "", weight: "", durationMinutes: "", distance: "" }],
      },
    ]);
  }

  function removeExercise(exIdx: number) {
    setExercises((prev) => prev.filter((_, i) => i !== exIdx));
  }

  function updateExercise(exIdx: number, patch: Partial<DraftExercise>) {
    setExercises((prev) =>
      prev.map((ex, i) => (i === exIdx ? { ...ex, ...patch } : ex))
    );
  }

  function addSet(exIdx: number) {
    setExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex;
        const lastSet = ex.sets[ex.sets.length - 1];
        return {
          ...ex,
          sets: [
            ...ex.sets,
            lastSet
              ? { ...lastSet }
              : { reps: "", weight: "", durationMinutes: "", distance: "" },
          ],
        };
      })
    );
  }

  function removeSet(exIdx: number, setIdx: number) {
    setExercises((prev) =>
      prev.map((ex, i) =>
        i === exIdx
          ? { ...ex, sets: ex.sets.filter((_, si) => si !== setIdx) }
          : ex
      )
    );
  }

  function updateSet(
    exIdx: number,
    setIdx: number,
    patch: Partial<DraftSetRow>
  ) {
    setExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s, si) => (si === setIdx ? { ...s, ...patch } : s)),
        };
      })
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const flattenedSets: Array<{
        exerciseName: string;
        exerciseType: ExerciseType;
        setNumber: number;
        reps?: number | null;
        weight?: number | null;
        durationMinutes?: number | null;
        distance?: number | null;
      }> = [];

      for (const ex of exercises) {
        const cleanName = ex.name.trim();
        if (!cleanName) continue;
        ex.sets.forEach((s, idx) => {
          const reps = s.reps.trim() ? parseInt(s.reps, 10) : null;
          const weight = s.weight.trim() ? parseFloat(s.weight) : null;
          const dur = s.durationMinutes.trim()
            ? parseFloat(s.durationMinutes)
            : null;
          const dist = s.distance.trim() ? parseFloat(s.distance) : null;

          if (reps != null || weight != null || dur != null || dist != null) {
            flattenedSets.push({
              exerciseName: cleanName,
              exerciseType: ex.exerciseType,
              setNumber: idx + 1,
              reps: reps != null && !Number.isNaN(reps) ? reps : null,
              weight: weight != null && !Number.isNaN(weight) ? weight : null,
              durationMinutes: dur != null && !Number.isNaN(dur) ? dur : null,
              distance: dist != null && !Number.isNaN(dist) ? dist : null,
            });
          }
        });
      }

      const pts = Math.max(0, parseInt(points || "0", 10) || 0);
      const dur = durationMinutes.trim() ? parseInt(durationMinutes, 10) : null;

      await logWorkoutSessionAction({
        templateId: template?.id ?? null,
        title: title.trim() || "Workout",
        category,
        date,
        points: pts,
        durationMinutes: dur != null && !Number.isNaN(dur) ? dur : null,
        notes: notes.trim() || null,
        unit,
        sets: flattenedSets,
      });

      toast.success(`Logged "${title.trim() || "Workout"}" (+${pts} pts)`);
      onClose();
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not log workout."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={template ? `Log ${template.name}` : "Log Workout Session"}
      description="Record sets, reps, weight, or cardio metrics."
      className="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="wl-title">Session Title</Label>
            <Input
              id="wl-title"
              required
              placeholder="e.g., Push Day, 5K Run"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="wl-date">Date</Label>
            <Input
              id="wl-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="wl-cat">Category</Label>
            <Select
              id="wl-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as WorkoutCategory)}
            >
              <option value="strength">Strength</option>
              <option value="cardio">Cardio</option>
              <option value="mobility">Mobility</option>
              <option value="sport">Sport</option>
              <option value="walk">Walk</option>
              <option value="other">Other</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="wl-pts">Activity Points</Label>
            <Input
              id="wl-pts"
              type="number"
              min={0}
              max={100}
              value={points}
              onChange={(e) => setPoints(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="wl-dur">Duration (min)</Label>
            <Input
              id="wl-dur"
              type="number"
              min={1}
              placeholder="45"
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
            />
          </div>
        </div>

        {/* Exercises & Sets */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label>Exercises</Label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addExercise}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Exercise
            </Button>
          </div>

          {exercises.map((ex, exIdx) => {
            const lastHint = formatLastHint(
              lastPerformance[ex.name.trim().toLowerCase()],
              ex.exerciseType,
              unit
            );

            return (
              <div
                key={exIdx}
                className="space-y-2.5 rounded-lg border border-border bg-secondary/25 p-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    placeholder="Exercise name (e.g., Bench Press)"
                    value={ex.name}
                    onChange={(e) =>
                      updateExercise(exIdx, { name: e.target.value })
                    }
                    className="flex-1 min-w-[160px]"
                  />
                  <Select
                    value={ex.exerciseType}
                    onChange={(e) =>
                      updateExercise(exIdx, {
                        exerciseType: e.target.value as ExerciseType,
                      })
                    }
                    className="w-32"
                  >
                    <option value="strength">Strength</option>
                    <option value="bodyweight">Bodyweight</option>
                    <option value="cardio">Cardio</option>
                  </Select>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeExercise(exIdx)}
                    title="Remove exercise"
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>

                {(ex.targetHint || lastHint) && (
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    {ex.targetHint && <span>{ex.targetHint}</span>}
                    {lastHint && (
                      <span className="inline-flex items-center gap-1 text-primary">
                        <History className="h-3 w-3" />
                        {lastHint}
                      </span>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  {ex.sets.map((s, setIdx) => (
                    <div
                      key={setIdx}
                      className="flex items-center gap-2 text-xs"
                    >
                      <span className="w-10 shrink-0 text-muted-foreground">
                        Set {setIdx + 1}
                      </span>

                      {ex.exerciseType === "strength" && (
                        <>
                          <Input
                            type="number"
                            step="0.5"
                            placeholder={`Weight (${unit})`}
                            value={s.weight}
                            onChange={(e) =>
                              updateSet(exIdx, setIdx, {
                                weight: e.target.value,
                              })
                            }
                            className="h-8 text-xs"
                          />
                          <Input
                            type="number"
                            placeholder="Reps"
                            value={s.reps}
                            onChange={(e) =>
                              updateSet(exIdx, setIdx, { reps: e.target.value })
                            }
                            className="h-8 text-xs"
                          />
                        </>
                      )}

                      {ex.exerciseType === "bodyweight" && (
                        <>
                          <Input
                            type="number"
                            placeholder="Reps"
                            value={s.reps}
                            onChange={(e) =>
                              updateSet(exIdx, setIdx, { reps: e.target.value })
                            }
                            className="h-8 text-xs"
                          />
                          <Input
                            type="number"
                            step="0.5"
                            placeholder="Duration (min)"
                            value={s.durationMinutes}
                            onChange={(e) =>
                              updateSet(exIdx, setIdx, {
                                durationMinutes: e.target.value,
                              })
                            }
                            className="h-8 text-xs"
                          />
                        </>
                      )}

                      {ex.exerciseType === "cardio" && (
                        <>
                          <Input
                            type="number"
                            step="0.5"
                            placeholder="Duration (min)"
                            value={s.durationMinutes}
                            onChange={(e) =>
                              updateSet(exIdx, setIdx, {
                                durationMinutes: e.target.value,
                              })
                            }
                            className="h-8 text-xs"
                          />
                          <Input
                            type="number"
                            step="0.1"
                            placeholder={`Distance (${distUnit})`}
                            value={s.distance}
                            onChange={(e) =>
                              updateSet(exIdx, setIdx, {
                                distance: e.target.value,
                              })
                            }
                            className="h-8 text-xs"
                          />
                        </>
                      )}

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 shrink-0"
                        onClick={() => removeSet(exIdx, setIdx)}
                        disabled={ex.sets.length <= 1}
                        title="Remove set"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                      </Button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => addSet(exIdx)}
                  >
                    <Plus className="h-3 w-3" />
                    Add Set
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="wl-notes">Notes (optional)</Label>
          <Textarea
            id="wl-notes"
            placeholder="How did it feel? Any PRs?"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save Workout"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
