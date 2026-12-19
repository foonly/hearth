import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { user, weightEntries } from "@/db/schema";
import { requireSession } from "@/lib/auth-guards";
import type { WeightUnit } from "@/lib/domain/units";
import { getTodayDateString } from "@/lib/utils";
import { WeightClient } from "./weight-client";

export default async function WeightPage() {
  const session = await requireSession();
  const today = getTodayDateString();

  const [[profile], entries] = await Promise.all([
    db.select().from(user).where(eq(user.id, session.user.id)).limit(1),
    db
      .select({
        id: weightEntries.id,
        date: weightEntries.date,
        weightKg: weightEntries.weightKg,
        bodyFatPct: weightEntries.bodyFatPct,
        waistCm: weightEntries.waistCm,
        notes: weightEntries.notes,
      })
      .from(weightEntries)
      .where(eq(weightEntries.userId, session.user.id))
      .orderBy(asc(weightEntries.date)),
  ]);

  const unit: WeightUnit = profile?.weightUnit === "lbs" ? "lbs" : "kg";

  return (
    <WeightClient
      entries={entries}
      unit={unit}
      goalWeightKg={profile?.goalWeightKg ?? null}
      today={today}
    />
  );
}
