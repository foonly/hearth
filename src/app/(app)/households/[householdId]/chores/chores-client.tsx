"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Circle,
  Clock,
  History,
  Pencil,
  Plus,
  Repeat,
  Trash2,
  User,
} from "lucide-react";
import { toast } from "sonner";
import {
  completeChoreAction,
  createChoreAction,
  deleteChoreAction,
  updateChoreAction,
} from "@/actions/chores";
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
import type { RecurrenceType } from "@/db/schema";
import {
  classifyChoreStatus,
  formatRecurrenceLabel,
} from "@/lib/domain/chores";
import { cn } from "@/lib/utils";

export interface ChoreRecord {
  id: string;
  title: string;
  description: string | null;
  recurrenceType: RecurrenceType;
  recurrenceInterval: number;
  recurrenceDaysOfWeek: number[] | null;
  assignedToUserId: string | null;
  assigneeName: string | null;
  nextDueDate: string | null;
  isArchived: boolean;
}

export interface ChoreCompletionRecord {
  id: string;
  choreTitle: string;
  completedByName: string | null;
  completedAt: string;
  notes: string | null;
}

interface MemberOption {
  id: string;
  name: string;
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

export function ChoresClient({
  householdId,
  householdName,
  chores,
  completions,
  members,
  today,
}: {
  householdId: string;
  householdName: string;
  chores: ChoreRecord[];
  completions: ChoreCompletionRecord[];
  members: MemberOption[];
  today: string;
}) {
  const router = useRouter();
  const [tab, setTab] = React.useState<"due" | "all" | "history">("due");
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingChore, setEditingChore] = React.useState<ChoreRecord | null>(
    null
  );
  const [submitting, setSubmitting] = React.useState(false);
  const [completingId, setCompletingId] = React.useState<string | null>(null);

  // Form state
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [recurrenceType, setRecurrenceType] =
    React.useState<RecurrenceType>("weekly");
  const [recurrenceInterval, setRecurrenceInterval] = React.useState(1);
  const [daysOfWeek, setDaysOfWeek] = React.useState<number[]>([]);
  const [assignedToUserId, setAssignedToUserId] = React.useState("");
  const [nextDueDate, setNextDueDate] = React.useState(today);

  function openCreate() {
    setEditingChore(null);
    setTitle("");
    setDescription("");
    setRecurrenceType("weekly");
    setRecurrenceInterval(1);
    setDaysOfWeek([]);
    setAssignedToUserId("");
    setNextDueDate(today);
    setModalOpen(true);
  }

  function openEdit(chore: ChoreRecord) {
    setEditingChore(chore);
    setTitle(chore.title);
    setDescription(chore.description ?? "");
    setRecurrenceType(chore.recurrenceType);
    setRecurrenceInterval(chore.recurrenceInterval);
    setDaysOfWeek(chore.recurrenceDaysOfWeek ?? []);
    setAssignedToUserId(chore.assignedToUserId ?? "");
    setNextDueDate(chore.nextDueDate ?? today);
    setModalOpen(true);
  }

  function toggleWeekday(day: number) {
    setDaysOfWeek((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        householdId,
        title,
        description,
        recurrenceType,
        recurrenceInterval,
        recurrenceDaysOfWeek:
          recurrenceType === "weekly" && daysOfWeek.length > 0
            ? daysOfWeek
            : null,
        assignedToUserId: assignedToUserId || null,
        nextDueDate: nextDueDate || null,
      };
      if (editingChore) {
        await updateChoreAction({ ...payload, choreId: editingChore.id });
        toast.success("Chore updated");
      } else {
        await createChoreAction(payload);
        toast.success("Chore added");
      }
      setModalOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save chore.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleComplete(chore: ChoreRecord) {
    setCompletingId(chore.id);
    try {
      const res = await completeChoreAction({
        choreId: chore.id,
        householdId,
      });
      toast.success(
        res.nextDueDate
          ? `Completed "${chore.title}" — next due ${res.nextDueDate}`
          : `Completed "${chore.title}"`
      );
      router.refresh();
    } catch {
      toast.error("Could not complete chore.");
    } finally {
      setCompletingId(null);
    }
  }

  async function handleDelete(chore: ChoreRecord) {
    if (!confirm(`Delete "${chore.title}"?`)) return;
    try {
      await deleteChoreAction({ choreId: chore.id, householdId });
      toast.success("Chore deleted");
      router.refresh();
    } catch {
      toast.error("Could not delete chore.");
    }
  }

  const activeChores = chores.filter((c) => !c.isArchived);
  const dueChores = activeChores.filter((c) => {
    const status = classifyChoreStatus(c.nextDueDate, today);
    return status === "overdue" || status === "today";
  });

  const shownChores = tab === "due" ? dueChores : activeChores;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {householdName}
          </p>
          <h1 className="text-2xl font-bold tracking-tight">Chores</h1>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Chore
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        <button
          type="button"
          onClick={() => setTab("due")}
          className={cn(
            "rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer",
            tab === "due"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-secondary hover:text-foreground"
          )}
        >
          Due &amp; Overdue ({dueChores.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("all")}
          className={cn(
            "rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer",
            tab === "all"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-secondary hover:text-foreground"
          )}
        >
          All Active ({activeChores.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("history")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer",
            tab === "history"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-secondary hover:text-foreground"
          )}
        >
          <History className="h-3.5 w-3.5" />
          History
        </button>
      </div>

      {tab === "history" ? (
        <Card>
          <CardHeader>
            <CardTitle>Recent Completions</CardTitle>
            <CardDescription>
              Last {completions.length} completed chores in {householdName}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {completions.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No completions logged yet.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {completions.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                  >
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                      <div>
                        <p className="font-medium">{item.choreTitle}</p>
                        <p className="text-xs text-muted-foreground">
                          Completed by {item.completedByName ?? "Unknown"}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {new Date(item.completedAt).toLocaleString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      ) : shownChores.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            <CheckCircle2 className="mx-auto mb-3 h-9 w-9 text-emerald-500" />
            <p className="font-medium">
              {tab === "due"
                ? "Nothing due today!"
                : "No active chores yet."}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {tab === "due"
                ? "Switch to All Active to see upcoming tasks."
                : "Add recurring or one-time chores to keep your household running smoothly."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {shownChores.map((chore) => {
            const status = classifyChoreStatus(chore.nextDueDate, today);
            return (
              <Card key={chore.id}>
                <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="flex min-w-0 items-start gap-3">
                    <button
                      type="button"
                      disabled={completingId === chore.id}
                      onClick={() => handleComplete(chore)}
                      className="mt-0.5 shrink-0 text-muted-foreground hover:text-primary disabled:opacity-50 cursor-pointer"
                      title="Mark complete"
                    >
                      <Circle className="h-5 w-5" />
                    </button>
                    <div className="min-w-0 space-y-1">
                      <p className="font-medium leading-snug">{chore.title}</p>
                      {chore.description && (
                        <p className="text-xs text-muted-foreground">
                          {chore.description}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Repeat className="h-3 w-3" />
                          {formatRecurrenceLabel({
                            recurrenceType: chore.recurrenceType,
                            recurrenceInterval: chore.recurrenceInterval,
                            recurrenceDaysOfWeek: chore.recurrenceDaysOfWeek,
                          })}
                        </span>
                        {chore.assigneeName && (
                          <span className="inline-flex items-center gap-1">
                            <User className="h-3 w-3" />
                            {chore.assigneeName}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {status === "overdue" && (
                      <Badge variant="destructive" className="gap-1">
                        <Clock className="h-3 w-3" />
                        Overdue ({chore.nextDueDate})
                      </Badge>
                    )}
                    {status === "today" && (
                      <Badge variant="warning">Due today</Badge>
                    )}
                    {status === "upcoming" && (
                      <Badge variant="secondary">Due {chore.nextDueDate}</Badge>
                    )}

                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEdit(chore)}
                      title="Edit chore"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(chore)}
                      title="Delete chore"
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingChore ? "Edit Chore" : "New Chore"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="c-title">Title</Label>
            <Input
              id="c-title"
              required
              placeholder="e.g., Vacuum living room, Take out recycling"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="c-desc">Notes (optional)</Label>
            <Textarea
              id="c-desc"
              placeholder="Extra details..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="c-rec">Repeat</Label>
              <Select
                id="c-rec"
                value={recurrenceType}
                onChange={(e) =>
                  setRecurrenceType(e.target.value as RecurrenceType)
                }
              >
                <option value="none">One-time</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="custom_days">Every N days</option>
              </Select>
            </div>

            {recurrenceType !== "none" && (
              <div className="space-y-2">
                <Label htmlFor="c-int">Interval</Label>
                <Input
                  id="c-int"
                  type="number"
                  min={1}
                  max={365}
                  value={recurrenceInterval}
                  onChange={(e) =>
                    setRecurrenceInterval(
                      Math.max(1, parseInt(e.target.value || "1", 10))
                    )
                  }
                />
              </div>
            )}
          </div>

          {recurrenceType === "weekly" && (
            <div className="space-y-2">
              <Label>Specific Days (optional)</Label>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAYS.map((d) => {
                  const active = daysOfWeek.includes(d.value);
                  return (
                    <button
                      key={d.value}
                      type="button"
                      onClick={() => toggleWeekday(d.value)}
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
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="c-due">Next Due Date</Label>
              <Input
                id="c-due"
                type="date"
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="c-assignee">Assigned To</Label>
              <Select
                id="c-assignee"
                value={assignedToUserId}
                onChange={(e) => setAssignedToUserId(e.target.value)}
              >
                <option value="">Anyone</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting
                ? "Saving..."
                : editingChore
                  ? "Save Changes"
                  : "Add Chore"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
