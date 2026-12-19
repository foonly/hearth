"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Scale, TrendingDown, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { upsertWeightEntryAction } from "@/actions/weight";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  formatWeight,
  formatWeightDelta,
  toDisplayWeight,
  type WeightUnit,
} from "@/lib/domain/units";

interface QuickWeightCardProps {
  today: string;
  unit: WeightUnit;
  todayWeightKg: number | null;
  latestWeightKg: number | null;
  change7dKg: number | null;
}

export function QuickWeightCard({
  today,
  unit,
  todayWeightKg,
  latestWeightKg,
  change7dKg,
}: QuickWeightCardProps) {
  const [value, setValue] = React.useState(
    todayWeightKg != null ? String(toDisplayWeight(todayWeightKg, unit)) : ""
  );
  const [saving, setSaving] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numeric = parseFloat(value);
    if (Number.isNaN(numeric) || numeric <= 0) {
      toast.error("Please enter a valid weight.");
      return;
    }
    setSaving(true);
    try {
      await upsertWeightEntryAction({
        date: today,
        weight: numeric,
        unit,
      });
      toast.success("Weight logged for today!");
    } catch {
      toast.error("Could not save weight.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-primary" />
            Personal Weight
          </CardTitle>
          <CardDescription>Quick daily check-in</CardDescription>
        </div>
        <Link
          href="/personal/weight"
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          Trends <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-baseline justify-between">
          <div>
            <p className="text-2xl font-bold tracking-tight">
              {latestWeightKg != null ? formatWeight(latestWeightKg, unit) : "—"}
            </p>
            <p className="text-xs text-muted-foreground">Latest entry</p>
          </div>
          {change7dKg != null && (
            <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
              {change7dKg <= 0 ? (
                <TrendingDown className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <TrendingUp className="h-3.5 w-3.5 text-amber-500" />
              )}
              <span>{formatWeightDelta(change7dKg, unit)} (7d avg)</span>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2">
          <Input
            type="number"
            step="0.1"
            placeholder={`Today's weight (${unit})`}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            aria-label={`Weight in ${unit}`}
          />
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? "..." : todayWeightKg != null ? "Update" : "Log"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
