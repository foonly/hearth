"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { subDays, format } from "date-fns";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Plus, Scale, Target, Trash2, TrendingDown, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import {
  deleteWeightEntryAction,
  upsertWeightEntryAction,
} from "@/actions/weight";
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
import { Textarea } from "@/components/ui/textarea";
import {
  formatWeight,
  formatWeightDelta,
  getLengthUnit,
  toDisplayLength,
  toDisplayWeight,
  type WeightUnit,
} from "@/lib/domain/units";
import { computeMovingAverage, computeWeightStats } from "@/lib/domain/weight";
import { cn } from "@/lib/utils";

export interface WeightEntryRecord {
  id: string;
  date: string;
  weightKg: number;
  bodyFatPct: number | null;
  waistCm: number | null;
  notes: string | null;
}

type RangeKey = "30d" | "90d" | "180d" | "365d" | "all";

export function WeightClient({
  entries,
  unit,
  goalWeightKg,
  today,
}: {
  entries: WeightEntryRecord[];
  unit: WeightUnit;
  goalWeightKg: number | null;
  today: string;
}) {
  const router = useRouter();
  const [range, setRange] = React.useState<RangeKey>("90d");

  // Form state
  const [date, setDate] = React.useState(today);
  const [weight, setWeight] = React.useState("");
  const [bodyFatPct, setBodyFatPct] = React.useState("");
  const [waist, setWaist] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const lengthUnit = getLengthUnit(unit);
  const stats = React.useMemo(
    () => computeWeightStats(entries, goalWeightKg),
    [entries, goalWeightKg]
  );

  const fullTrend = React.useMemo(
    () => computeMovingAverage(entries, 7),
    [entries]
  );

  const chartData = React.useMemo(() => {
    const daysMap: Record<Exclude<RangeKey, "all">, number> = {
      "30d": 30,
      "90d": 90,
      "180d": 180,
      "365d": 365,
    };
    const cutoff =
      range === "all"
        ? null
        : format(subDays(new Date(), daysMap[range]), "yyyy-MM-dd");

    return fullTrend
      .filter((p) => !cutoff || p.date >= cutoff)
      .map((p) => ({
        date: p.date,
        label: p.date.slice(5), // MM-DD
        weight: toDisplayWeight(p.weightKg, unit),
        movingAvg: toDisplayWeight(p.movingAverageKg, unit),
      }));
  }, [fullTrend, range, unit]);

  const goalDisplay =
    goalWeightKg != null ? toDisplayWeight(goalWeightKg, unit) : null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numericWeight = parseFloat(weight);
    if (Number.isNaN(numericWeight) || numericWeight <= 0) {
      toast.error("Please enter a valid weight.");
      return;
    }

    const bf = bodyFatPct ? parseFloat(bodyFatPct) : null;
    const w = waist ? parseFloat(waist) : null;

    setSaving(true);
    try {
      await upsertWeightEntryAction({
        date,
        weight: numericWeight,
        unit,
        bodyFatPct: bf != null && !Number.isNaN(bf) ? bf : null,
        waist: w != null && !Number.isNaN(w) ? w : null,
        notes: notes.trim() || null,
      });
      toast.success(`Weight logged for ${date}`);
      setWeight("");
      setBodyFatPct("");
      setWaist("");
      setNotes("");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save entry.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string, entryDate: string) {
    if (!confirm(`Delete weight entry for ${entryDate}?`)) return;
    try {
      await deleteWeightEntryAction(id);
      toast.success("Entry deleted");
      router.refresh();
    } catch {
      toast.error("Could not delete entry.");
    }
  }

  const sortedDesc = [...entries].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Personal
        </p>
        <h1 className="text-2xl font-bold tracking-tight">
          Weight &amp; Body Metrics
        </h1>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Current Weight</CardDescription>
            <CardTitle className="text-2xl">
              {stats.latestWeightKg != null
                ? formatWeight(stats.latestWeightKg, unit)
                : "—"}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>7-Day Moving Avg</CardDescription>
            <CardTitle className="text-2xl">
              {stats.latestMovingAvgKg != null
                ? formatWeight(stats.latestMovingAvgKg, unit)
                : "—"}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>7-Day / 30-Day Trend</CardDescription>
            <CardTitle className="flex items-center gap-2 text-lg">
              {stats.change7dKg != null ? (
                <span className="inline-flex items-center gap-1">
                  {stats.change7dKg <= 0 ? (
                    <TrendingDown className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <TrendingUp className="h-4 w-4 text-amber-500" />
                  )}
                  {formatWeightDelta(stats.change7dKg, unit)}
                </span>
              ) : (
                "—"
              )}
              {stats.change30dKg != null && (
                <span className="text-xs font-normal text-muted-foreground">
                  / {formatWeightDelta(stats.change30dKg, unit)} (30d)
                </span>
              )}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1">
              <Target className="h-3.5 w-3.5" />
              Goal Weight
            </CardDescription>
            <CardTitle className="text-2xl">
              {goalWeightKg != null ? formatWeight(goalWeightKg, unit) : "Not set"}
            </CardTitle>
            {stats.distanceToGoalKg != null && (
              <p className="text-xs text-muted-foreground">
                {formatWeightDelta(stats.distanceToGoalKg, unit)} from goal
              </p>
            )}
          </CardHeader>
        </Card>
      </div>

      {/* Chart + Log Form */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Weight Trend ({unit})</CardTitle>
              <CardDescription>
                Daily weigh-ins vs. smoothed 7-day moving average
              </CardDescription>
            </div>
            <div className="flex gap-1">
              {(["30d", "90d", "180d", "365d", "all"] as RangeKey[]).map(
                (r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRange(r)}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-xs font-medium uppercase transition-colors cursor-pointer",
                      range === r
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {r}
                  </button>
                )
              )}
            </div>
          </CardHeader>
          <CardContent>
            {chartData.length === 0 ? (
              <div className="flex h-64 flex-col items-center justify-center rounded-lg border border-dashed border-border text-center text-sm text-muted-foreground">
                <Scale className="mb-2 h-8 w-8 opacity-50" />
                Log your first weigh-in to see your trend chart.
              </div>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={chartData}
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
                    {goalDisplay != null && (
                      <ReferenceLine
                        y={goalDisplay}
                        stroke="#10b981"
                        strokeDasharray="4 4"
                        label={{
                          value: `Goal (${goalDisplay})`,
                          fill: "#10b981",
                          fontSize: 11,
                          position: "insideTopRight",
                        }}
                      />
                    )}
                    <Line
                      type="monotone"
                      dataKey="weight"
                      name={`Daily (${unit})`}
                      stroke="#a8a29e"
                      strokeWidth={1.5}
                      dot={{ r: 3 }}
                      activeDot={{ r: 5 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="movingAvg"
                      name={`7-Day Avg (${unit})`}
                      stroke="#d97706"
                      strokeWidth={2.5}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Log Form */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-primary" />
              Log Weigh-In
            </CardTitle>
            <CardDescription>
              Logging an existing date updates that day&apos;s entry.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="w-date">Date</Label>
                <Input
                  id="w-date"
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="w-val">Weight ({unit})</Label>
                <Input
                  id="w-val"
                  type="number"
                  step="0.1"
                  required
                  placeholder={unit === "kg" ? "75.4" : "166.2"}
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="w-bf">Body Fat %</Label>
                  <Input
                    id="w-bf"
                    type="number"
                    step="0.1"
                    placeholder="Optional"
                    value={bodyFatPct}
                    onChange={(e) => setBodyFatPct(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="w-waist">Waist ({lengthUnit})</Label>
                  <Input
                    id="w-waist"
                    type="number"
                    step="0.1"
                    placeholder="Optional"
                    value={waist}
                    onChange={(e) => setWaist(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="w-notes">Notes (optional)</Label>
                <Textarea
                  id="w-notes"
                  placeholder="Morning weigh-in, post-workout..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
              <Button type="submit" className="w-full" disabled={saving}>
                {saving ? "Saving..." : "Save Entry"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* History Table */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Entries</CardTitle>
        </CardHeader>
        <CardContent>
          {sortedDesc.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              No entries yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs uppercase text-muted-foreground">
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4">Weight</th>
                    <th className="py-2 pr-4">Body Fat</th>
                    <th className="py-2 pr-4">Waist</th>
                    <th className="py-2 pr-4">Notes</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {sortedDesc.slice(0, 30).map((entry) => (
                    <tr key={entry.id}>
                      <td className="py-2.5 pr-4 font-medium">{entry.date}</td>
                      <td className="py-2.5 pr-4">
                        {formatWeight(entry.weightKg, unit)}
                      </td>
                      <td className="py-2.5 pr-4 text-muted-foreground">
                        {entry.bodyFatPct != null ? `${entry.bodyFatPct}%` : "—"}
                      </td>
                      <td className="py-2.5 pr-4 text-muted-foreground">
                        {entry.waistCm != null
                          ? `${toDisplayLength(entry.waistCm, unit)} ${lengthUnit}`
                          : "—"}
                      </td>
                      <td className="py-2.5 pr-4 text-muted-foreground">
                        {entry.notes ?? "—"}
                      </td>
                      <td className="py-2.5 text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(entry.id, entry.date)}
                          title="Delete entry"
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
