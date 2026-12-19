"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, Circle, Clock } from "lucide-react";
import { toast } from "sonner";
import { completeChoreAction } from "@/actions/chores";
import { Badge } from "@/components/ui/badge";
import { classifyChoreStatus } from "@/lib/domain/chores";
import { cn } from "@/lib/utils";

export interface DashboardChoreItem {
  id: string;
  householdId: string;
  householdName: string;
  title: string;
  nextDueDate: string | null;
  assignedToUserId: string | null;
  assigneeName: string | null;
}

export function DashboardChoreList({
  chores,
  currentUserId,
  today,
}: {
  chores: DashboardChoreItem[];
  currentUserId: string;
  today: string;
}) {
  const [filter, setFilter] = React.useState<"all" | "mine">("all");
  const [pendingId, setPendingId] = React.useState<string | null>(null);

  const visible = chores.filter((c) => {
    if (filter === "mine") {
      return c.assignedToUserId === currentUserId || c.assignedToUserId === null;
    }
    return true;
  });

  async function handleComplete(chore: DashboardChoreItem) {
    setPendingId(chore.id);
    try {
      await completeChoreAction({
        choreId: chore.id,
        householdId: chore.householdId,
      });
      toast.success(`Completed "${chore.title}"`);
    } catch {
      toast.error("Failed to complete chore.");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={cn(
            "rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
            filter === "all"
              ? "bg-primary text-primary-foreground"
              : "bg-secondary text-secondary-foreground hover:opacity-80"
          )}
        >
          All ({chores.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter("mine")}
          className={cn(
            "rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
            filter === "mine"
              ? "bg-primary text-primary-foreground"
              : "bg-secondary text-secondary-foreground hover:opacity-80"
          )}
        >
          Mine &amp; Unassigned
        </button>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-emerald-500" />
          All caught up for today!
        </div>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {visible.map((chore) => {
            const status = classifyChoreStatus(chore.nextDueDate, today);
            const isLoading = pendingId === chore.id;
            return (
              <li
                key={chore.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => handleComplete(chore)}
                    className="shrink-0 text-muted-foreground hover:text-primary disabled:opacity-50 cursor-pointer"
                    title="Mark complete"
                    aria-label={`Mark ${chore.title} complete`}
                  >
                    <Circle className="h-5 w-5" />
                  </button>
                  <div className="min-w-0">
                    <Link
                      href={`/households/${chore.householdId}/chores`}
                      className="block truncate text-sm font-medium hover:text-primary"
                    >
                      {chore.title}
                    </Link>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span>{chore.householdName}</span>
                      {chore.assigneeName && (
                        <span>• {chore.assigneeName}</span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="shrink-0">
                  {status === "overdue" ? (
                    <Badge variant="destructive" className="gap-1">
                      <Clock className="h-3 w-3" />
                      Overdue ({chore.nextDueDate})
                    </Badge>
                  ) : (
                    <Badge variant="warning">Due today</Badge>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
