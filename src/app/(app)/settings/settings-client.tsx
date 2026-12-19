"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Dumbbell, Monitor, Moon, Scale, Sun } from "lucide-react";
import { toast } from "sonner";
import { updateSettingsAction } from "@/actions/settings";
import type { PersonalModule } from "@/db/schema";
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
import {
  toDisplayWeight,
  type WeightUnit,
} from "@/lib/domain/units";
import { cn } from "@/lib/utils";

interface SettingsClientProps {
  initialName: string;
  email: string;
  initialUnit: WeightUnit;
  initialGoalWeightKg: number | null;
  initialPersonalModules: PersonalModule[];
}

export function SettingsClient({
  initialName,
  email,
  initialUnit,
  initialGoalWeightKg,
  initialPersonalModules,
}: SettingsClientProps) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  const [name, setName] = React.useState(initialName);
  const [weightUnit, setWeightUnit] = React.useState<WeightUnit>(initialUnit);
  const [goalWeight, setGoalWeight] = React.useState(
    initialGoalWeightKg != null
      ? String(toDisplayWeight(initialGoalWeightKg, initialUnit))
      : ""
  );
  const [personalModules, setPersonalModules] = React.useState<
    PersonalModule[]
  >(initialPersonalModules);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  function togglePersonalModule(mod: PersonalModule) {
    setPersonalModules((prev) =>
      prev.includes(mod) ? prev.filter((m) => m !== mod) : [...prev, mod]
    );
  }

  function handleUnitSwitch(nextUnit: WeightUnit) {
    if (nextUnit === weightUnit) return;
    // Convert currently typed goal weight so user doesn't lose their value
    const numeric = parseFloat(goalWeight);
    if (!Number.isNaN(numeric) && numeric > 0) {
      const converted =
        nextUnit === "lbs" ? numeric * 2.2046226218 : numeric / 2.2046226218;
      setGoalWeight((Math.round(converted * 10) / 10).toString());
    }
    setWeightUnit(nextUnit);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsedGoal = goalWeight.trim() ? parseFloat(goalWeight) : null;
    if (parsedGoal != null && (Number.isNaN(parsedGoal) || parsedGoal <= 0)) {
      toast.error("Goal weight must be a positive number.");
      return;
    }

    setSaving(true);
    try {
      await updateSettingsAction({
        name,
        weightUnit,
        goalWeight: parsedGoal,
        enabledPersonalModules: personalModules,
      });
      toast.success("Settings saved!");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage your profile, measurement units, and appearance.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Profile &amp; Tracking Preferences</CardTitle>
          <CardDescription>
            All historical weight entries automatically convert when you switch
            units.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="s-name">Display Name</Label>
              <Input
                id="s-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="s-email">Email</Label>
              <Input id="s-email" disabled value={email} />
            </div>

            <div className="space-y-2">
              <Label>Personal Modules</Label>
              <p className="text-xs text-muted-foreground">
                Choose which personal trackers appear in your sidebar and on the
                Today dashboard. Turning a module off keeps your data safe.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {[
                  {
                    id: "workouts" as PersonalModule,
                    label: "Activity & Workouts",
                    icon: Dumbbell,
                  },
                  {
                    id: "weight" as PersonalModule,
                    label: "Weight & Metrics",
                    icon: Scale,
                  },
                ].map(({ id, label, icon: Icon }) => {
                  const active = personalModules.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => togglePersonalModule(id)}
                      className={cn(
                        "inline-flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors cursor-pointer",
                        active
                          ? "border-primary bg-accent text-accent-foreground"
                          : "border-border bg-background text-muted-foreground hover:bg-secondary"
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Preferred Units</Label>
                <div className="flex gap-2">
                  {(["kg", "lbs"] as WeightUnit[]).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => handleUnitSwitch(u)}
                      className={cn(
                        "flex-1 rounded-md border py-2 text-sm font-medium transition-colors cursor-pointer",
                        weightUnit === u
                          ? "border-primary bg-accent text-accent-foreground"
                          : "border-border bg-background text-muted-foreground hover:bg-secondary"
                      )}
                    >
                      {u === "kg" ? "Metric (kg / cm)" : "Imperial (lbs / in)"}
                    </button>
                  ))}
                </div>
              </div>

              {personalModules.includes("weight") && (
                <div className="space-y-2">
                  <Label htmlFor="s-goal">Goal Weight ({weightUnit})</Label>
                  <Input
                    id="s-goal"
                    type="number"
                    step="0.1"
                    placeholder="Optional"
                    value={goalWeight}
                    onChange={(e) => setGoalWeight(e.target.value)}
                  />
                </div>
              )}
            </div>

            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Preferences"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
          <CardDescription>
            Choose how Hearth looks on this device.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: "light", label: "Light", icon: Sun },
              { id: "dark", label: "Dark", icon: Moon },
              { id: "system", label: "System", icon: Monitor },
            ].map(({ id, label, icon: Icon }) => {
              const active = mounted && theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTheme(id)}
                  className={cn(
                    "flex flex-col items-center gap-1.5 rounded-lg border py-3 text-xs font-medium transition-colors cursor-pointer",
                    active
                      ? "border-primary bg-accent text-accent-foreground"
                      : "border-border bg-background text-muted-foreground hover:bg-secondary"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
