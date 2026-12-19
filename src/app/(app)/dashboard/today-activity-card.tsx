"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Dumbbell,
  Flame,
  Plus,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { quickLogActivityAction } from "@/actions/workouts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { WorkoutCategory, WorkoutMode } from "@/db/schema";

interface QuickPreset {
  id: string;
  name: string;
  category: WorkoutCategory;
  defaultPoints: number;
  defaultDurationMinutes: number | null;
}

interface TodayActivityCardProps {
  mode: WorkoutMode;
  today: string;
  todayPoints: number;
  weekPoints: number;
  dailyGoal: number | null;
  weeklyGoal: number | null;
  weeklyStreak: number;
  todayScheduled: QuickPreset[];
  completedTemplateIdsToday: string[];
  topPresets: QuickPreset[];
}

export function TodayActivityCard({
  mode,
  today,
  todayPoints,
  weekPoints,
  dailyGoal,
  weeklyGoal,
  weeklyStreak,
  todayScheduled,
  completedTemplateIdsToday,
  topPresets,
}: TodayActivityCardProps) {
  const router = useRouter();
  const [loggingId, setLoggingId] = React.useState<string | null>(null);
  const completedSet = new Set(completedTemplateIdsToday);

  async function handleQuickLog(preset: QuickPreset) {
    setLoggingId(preset.id);
    try {
      await quickLogActivityAction({
        templateId: preset.id,
        title: preset.name,
        category: preset.category,
        date: today,
        points: preset.defaultPoints,
        durationMinutes: preset.defaultDurationMinutes,
      });
      toast.success(`Logged ${preset.name} (+${preset.defaultPoints} pts)`);
      router.refresh();
    } catch {
      toast.error("Could not log activity.");
    } finally {
      setLoggingId(null);
    }
  }

  const weekPct =
    weeklyGoal && weeklyGoal > 0
      ? Math.min(100, Math.round((weekPoints / weeklyGoal) * 100))
      : null;

  const dailyPct =
    dailyGoal && dailyGoal > 0
      ? Math.min(100, Math.round((todayPoints / dailyGoal) * 100))
      : null;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            {mode === "simple" ? (
              <Sparkles className="h-4 w-4 text-primary" />
            ) : (
              <Dumbbell className="h-4 w-4 text-primary" />
            )}
            {mode === "simple" ? "Activity Points" : "Today's Workout"}
          </CardTitle>
          <CardDescription>
            {weeklyStreak > 0
              ? `${weeklyStreak}-week streak going!`
              : "Personal movement & training"}
          </CardDescription>
        </div>
        <Link
          href="/personal/workouts"
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          Open <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Progress summary */}
        <div className="space-y-2">
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-medium">This week</span>
            <span className="font-semibold">
              {weekPoints}
              {weeklyGoal ? ` / ${weeklyGoal} pts` : " pts"}
            </span>
          </div>
          {weekPct != null && (
            <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${weekPct}%` }}
              />
            </div>
          )}

          {dailyGoal && dailyPct != null && (
            <div className="pt-1 space-y-1">
              <div className="flex items-baseline justify-between text-xs text-muted-foreground">
                <span>Today</span>
                <span>
                  {todayPoints} / {dailyGoal} pts
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${dailyPct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Today's scheduled items */}
        {todayScheduled.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">
              Scheduled today
            </p>
            <div className="space-y-1.5">
              {todayScheduled.map((item) => {
                const done = completedSet.has(item.id);
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-sm"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {done ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                      ) : (
                        <Flame className="h-4 w-4 shrink-0 text-primary" />
                      )}
                      <span className="truncate font-medium">{item.name}</span>
                    </div>
                    {done ? (
                      <Badge variant="success">Done</Badge>
                    ) : mode === "simple" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={loggingId === item.id}
                        onClick={() => handleQuickLog(item)}
                      >
                        +{item.defaultPoints} pts
                      </Button>
                    ) : (
                      <Link href="/personal/workouts">
                        <Button size="sm">Log</Button>
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Quick-tap presets in Simple Mode */}
        {mode === "simple" && topPresets.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">
              Quick log
            </p>
            <div className="flex flex-wrap gap-1.5">
              {topPresets.slice(0, 4).map((p) => (
                <Button
                  key={p.id}
                  size="sm"
                  variant="secondary"
                  disabled={loggingId === p.id}
                  onClick={() => handleQuickLog(p)}
                  className="h-7 text-xs"
                >
                  <Plus className="h-3 w-3" />
                  {p.name} ({p.defaultPoints})
                </Button>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
