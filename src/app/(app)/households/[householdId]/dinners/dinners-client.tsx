"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { addDays, format, parseISO } from "date-fns";
import {
  BookOpen,
  CalendarDays,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  clearDinnerPlanAction,
  createMealAction,
  deleteMealAction,
  updateMealAction,
  upsertDinnerPlanAction,
} from "@/actions/dinners";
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
import { cn } from "@/lib/utils";

export interface MealRecord {
  id: string;
  name: string;
  description: string | null;
  recipeUrl: string | null;
  prepMinutes: number | null;
  tags: string[];
}

export interface DinnerPlanRecord {
  id: string;
  date: string;
  mealId: string | null;
  mealName: string | null;
  customTitle: string | null;
  cookUserId: string | null;
  cookName: string | null;
  notes: string | null;
}

interface MemberOption {
  id: string;
  name: string;
}

export function DinnersClient({
  householdId,
  householdName,
  weekStart,
  today,
  plans,
  meals,
  members,
}: {
  householdId: string;
  householdName: string;
  weekStart: string;
  today: string;
  plans: DinnerPlanRecord[];
  meals: MealRecord[];
  members: MemberOption[];
}) {
  const router = useRouter();
  const [view, setView] = React.useState<"week" | "library">("week");

  // Plan slot modal state
  const [selectedDate, setSelectedDate] = React.useState<string | null>(null);
  const [planMode, setPlanMode] = React.useState<"saved" | "custom">("saved");
  const [selectedMealId, setSelectedMealId] = React.useState("");
  const [customTitle, setCustomTitle] = React.useState("");
  const [cookUserId, setCookUserId] = React.useState("");
  const [planNotes, setPlanNotes] = React.useState("");
  const [savingPlan, setSavingPlan] = React.useState(false);

  // Meal library modal state
  const [mealModalOpen, setMealModalOpen] = React.useState(false);
  const [editingMeal, setEditingMeal] = React.useState<MealRecord | null>(null);
  const [mealName, setMealName] = React.useState("");
  const [mealDesc, setMealDesc] = React.useState("");
  const [mealUrl, setMealUrl] = React.useState("");
  const [mealPrep, setMealPrep] = React.useState("");
  const [mealTags, setMealTags] = React.useState("");
  const [savingMeal, setSavingMeal] = React.useState(false);
  const [mealSearch, setMealSearch] = React.useState("");

  const weekStartDate = parseISO(weekStart);
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(weekStartDate, i);
    return {
      date: format(d, "yyyy-MM-dd"),
      dayLabel: format(d, "EEE"),
      dateLabel: format(d, "MMM d"),
    };
  });

  const planByDate = new Map(plans.map((p) => [p.date, p]));

  function navigateWeek(offsetDays: number) {
    const target = format(addDays(weekStartDate, offsetDays), "yyyy-MM-dd");
    router.push(`/households/${householdId}/dinners?week=${target}`);
  }

  function openDayModal(date: string) {
    const existing = planByDate.get(date);
    setSelectedDate(date);
    if (existing?.mealId) {
      setPlanMode("saved");
      setSelectedMealId(existing.mealId);
      setCustomTitle("");
    } else if (existing?.customTitle) {
      setPlanMode("custom");
      setSelectedMealId("");
      setCustomTitle(existing.customTitle);
    } else {
      setPlanMode(meals.length > 0 ? "saved" : "custom");
      setSelectedMealId(meals[0]?.id ?? "");
      setCustomTitle("");
    }
    setCookUserId(existing?.cookUserId ?? "");
    setPlanNotes(existing?.notes ?? "");
  }

  async function handleSavePlan(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedDate) return;
    setSavingPlan(true);
    try {
      await upsertDinnerPlanAction({
        householdId,
        date: selectedDate,
        mealId: planMode === "saved" ? selectedMealId || null : null,
        customTitle: planMode === "custom" ? customTitle.trim() || null : null,
        cookUserId: cookUserId || null,
        notes: planNotes.trim() || null,
      });
      toast.success("Dinner plan saved!");
      setSelectedDate(null);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save plan.");
    } finally {
      setSavingPlan(false);
    }
  }

  async function handleClearPlan() {
    if (!selectedDate) return;
    setSavingPlan(true);
    try {
      await clearDinnerPlanAction({ householdId, date: selectedDate });
      toast.success("Cleared dinner slot");
      setSelectedDate(null);
      router.refresh();
    } catch {
      toast.error("Could not clear slot.");
    } finally {
      setSavingPlan(false);
    }
  }

  function openCreateMeal() {
    setEditingMeal(null);
    setMealName("");
    setMealDesc("");
    setMealUrl("");
    setMealPrep("");
    setMealTags("");
    setMealModalOpen(true);
  }

  function openEditMeal(meal: MealRecord) {
    setEditingMeal(meal);
    setMealName(meal.name);
    setMealDesc(meal.description ?? "");
    setMealUrl(meal.recipeUrl ?? "");
    setMealPrep(meal.prepMinutes != null ? String(meal.prepMinutes) : "");
    setMealTags((meal.tags ?? []).join(", "));
    setMealModalOpen(true);
  }

  async function handleSaveMeal(e: React.FormEvent) {
    e.preventDefault();
    setSavingMeal(true);
    try {
      const tags = mealTags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      const prep = mealPrep ? parseInt(mealPrep, 10) : null;
      const payload = {
        householdId,
        name: mealName,
        description: mealDesc,
        recipeUrl: mealUrl,
        prepMinutes: Number.isNaN(prep) ? null : prep,
        tags,
      };
      if (editingMeal) {
        await updateMealAction({ ...payload, mealId: editingMeal.id });
        toast.success("Meal updated");
      } else {
        await createMealAction(payload);
        toast.success("Meal saved to library");
      }
      setMealModalOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save meal.");
    } finally {
      setSavingMeal(false);
    }
  }

  async function handleDeleteMeal(meal: MealRecord) {
    if (!confirm(`Delete "${meal.name}" from your meal library?`)) return;
    try {
      await deleteMealAction({ mealId: meal.id, householdId });
      toast.success("Meal deleted");
      router.refresh();
    } catch {
      toast.error("Could not delete meal.");
    }
  }

  const filteredMeals = meals.filter((m) => {
    const q = mealSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) ||
      (m.description ?? "").toLowerCase().includes(q) ||
      (m.tags ?? []).some((t) => t.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {householdName}
          </p>
          <h1 className="text-2xl font-bold tracking-tight">Dinner Planning</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={openCreateMeal}>
            <Plus className="h-4 w-4" />
            Save New Meal
          </Button>
        </div>
      </div>

      {/* View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setView("week")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer",
              view === "week"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground"
            )}
          >
            <CalendarDays className="h-4 w-4" />
            Weekly Plan
          </button>
          <button
            type="button"
            onClick={() => setView("library")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer",
              view === "library"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground"
            )}
          >
            <BookOpen className="h-4 w-4" />
            Meal Library ({meals.length})
          </button>
        </div>

        {view === "week" && (
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="icon"
              onClick={() => navigateWeek(-7)}
              aria-label="Previous week"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                router.push(`/households/${householdId}/dinners`)
              }
            >
              This Week
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => navigateWeek(7)}
              aria-label="Next week"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>

      {view === "week" ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
          {weekDays.map((day) => {
            const plan = planByDate.get(day.date);
            const title = plan?.mealName || plan?.customTitle;
            const isToday = day.date === today;

            return (
              <button
                key={day.date}
                type="button"
                onClick={() => openDayModal(day.date)}
                className={cn(
                  "flex min-h-[150px] flex-col justify-between rounded-xl border p-3.5 text-left transition-all hover:border-primary cursor-pointer",
                  isToday
                    ? "border-primary bg-accent/40 ring-1 ring-primary/30"
                    : "border-border bg-card"
                )}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {day.dayLabel}
                    </span>
                    <span
                      className={cn(
                        "text-xs",
                        isToday
                          ? "font-bold text-primary"
                          : "text-muted-foreground"
                      )}
                    >
                      {day.dateLabel}
                    </span>
                  </div>

                  {title ? (
                    <p className="text-sm font-semibold leading-snug">
                      {title}
                    </p>
                  ) : (
                    <p className="text-xs italic text-muted-foreground/80">
                      + Plan dinner
                    </p>
                  )}

                  {plan?.notes && (
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                      {plan.notes}
                    </p>
                  )}
                </div>

                {plan?.cookName && (
                  <div className="mt-3 flex items-center gap-1 border-t border-border/70 pt-2 text-[11px] text-muted-foreground">
                    <ChefHat className="h-3 w-3 shrink-0 text-primary" />
                    <span className="truncate">{plan.cookName}</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          <Input
            placeholder="Search saved meals or tags..."
            value={mealSearch}
            onChange={(e) => setMealSearch(e.target.value)}
            className="max-w-sm"
          />

          {filteredMeals.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-12 text-center">
                <BookOpen className="mx-auto mb-3 h-9 w-9 text-muted-foreground/60" />
                <p className="font-medium">No saved meals yet</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Save your household favorites so you can quickly slot them
                  into any week.
                </p>
                <Button className="mt-4" onClick={openCreateMeal}>
                  <Plus className="h-4 w-4" />
                  Add First Meal
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredMeals.map((meal) => (
                <Card key={meal.id} className="flex flex-col justify-between">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="leading-snug">{meal.name}</CardTitle>
                      <div className="flex shrink-0 gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditMeal(meal)}
                          title="Edit meal"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteMeal(meal)}
                          title="Delete meal"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </div>
                    </div>
                    {meal.description && (
                      <CardDescription>{meal.description}</CardDescription>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      {meal.prepMinutes && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {meal.prepMinutes} min
                        </span>
                      )}
                      {meal.recipeUrl && (
                        <a
                          href={meal.recipeUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-primary hover:underline"
                        >
                          Recipe <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                    {meal.tags && meal.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {meal.tags.map((tag) => (
                          <Badge key={tag} variant="secondary">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Assign Dinner Modal */}
      <Modal
        open={selectedDate !== null}
        onClose={() => setSelectedDate(null)}
        title={
          selectedDate
            ? `Dinner for ${format(parseISO(selectedDate), "EEEE, MMM d")}`
            : "Plan Dinner"
        }
      >
        <form onSubmit={handleSavePlan} className="space-y-4">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPlanMode("saved")}
              disabled={meals.length === 0}
              className={cn(
                "flex-1 rounded-md border py-1.5 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50",
                planMode === "saved"
                  ? "border-primary bg-accent text-accent-foreground"
                  : "border-border text-muted-foreground"
              )}
            >
              From Meal Library
            </button>
            <button
              type="button"
              onClick={() => setPlanMode("custom")}
              className={cn(
                "flex-1 rounded-md border py-1.5 text-xs font-medium transition-colors cursor-pointer",
                planMode === "custom"
                  ? "border-primary bg-accent text-accent-foreground"
                  : "border-border text-muted-foreground"
              )}
            >
              Custom / Quick Entry
            </button>
          </div>

          {planMode === "saved" ? (
            <div className="space-y-2">
              <Label htmlFor="dp-meal">Saved Meal</Label>
              <Select
                id="dp-meal"
                value={selectedMealId}
                onChange={(e) => setSelectedMealId(e.target.value)}
                required
              >
                <option value="">Select a meal...</option>
                {meals.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </Select>
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="dp-custom">Dinner Title</Label>
              <Input
                id="dp-custom"
                required
                placeholder="e.g., Thai Takeout, Leftovers, Pasta Night"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
              />
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="dp-cook">Who&apos;s Cooking?</Label>
            <Select
              id="dp-cook"
              value={cookUserId}
              onChange={(e) => setCookUserId(e.target.value)}
            >
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="dp-notes">Notes (optional)</Label>
            <Textarea
              id="dp-notes"
              placeholder="e.g., Defrost chicken in the morning"
              value={planNotes}
              onChange={(e) => setPlanNotes(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-2">
            {selectedDate && planByDate.has(selectedDate) ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleClearPlan}
                disabled={savingPlan}
              >
                Clear Day
              </Button>
            ) : (
              <div />
            )}
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelectedDate(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingPlan}>
                {savingPlan ? "Saving..." : "Save Dinner"}
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Meal Library Modal */}
      <Modal
        open={mealModalOpen}
        onClose={() => setMealModalOpen(false)}
        title={editingMeal ? "Edit Meal" : "Save Meal to Library"}
      >
        <form onSubmit={handleSaveMeal} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="m-name">Meal Name</Label>
            <Input
              id="m-name"
              required
              placeholder="e.g., Sheet-Pan Lemon Salmon"
              value={mealName}
              onChange={(e) => setMealName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="m-desc">Description / Ingredients Note</Label>
            <Textarea
              id="m-desc"
              placeholder="Short summary or key ingredients..."
              value={mealDesc}
              onChange={(e) => setMealDesc(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="m-prep">Prep Time (minutes)</Label>
              <Input
                id="m-prep"
                type="number"
                min={1}
                placeholder="30"
                value={mealPrep}
                onChange={(e) => setMealPrep(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="m-tags">Tags (comma-separated)</Label>
              <Input
                id="m-tags"
                placeholder="quick, vegetarian, kid-friendly"
                value={mealTags}
                onChange={(e) => setMealTags(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="m-url">Recipe URL (optional)</Label>
            <Input
              id="m-url"
              type="url"
              placeholder="https://..."
              value={mealUrl}
              onChange={(e) => setMealUrl(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setMealModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={savingMeal}>
              {savingMeal ? "Saving..." : "Save Meal"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
