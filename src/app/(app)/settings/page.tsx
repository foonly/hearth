import { eq } from "drizzle-orm";
import { db } from "@/db";
import { DEFAULT_PERSONAL_MODULES, user } from "@/db/schema";
import { requireSession } from "@/lib/auth-guards";
import type { WeightUnit } from "@/lib/domain/units";
import { SettingsClient } from "./settings-client";

export default async function SettingsPage() {
  const session = await requireSession();

  const [profile] = await db
    .select()
    .from(user)
    .where(eq(user.id, session.user.id))
    .limit(1);

  const unit: WeightUnit = profile?.weightUnit === "lbs" ? "lbs" : "kg";

  return (
    <SettingsClient
      initialName={profile?.name ?? session.user.name}
      email={profile?.email ?? session.user.email}
      initialUnit={unit}
      initialGoalWeightKg={profile?.goalWeightKg ?? null}
      initialPersonalModules={
        profile?.enabledPersonalModules ?? DEFAULT_PERSONAL_MODULES
      }
    />
  );
}
