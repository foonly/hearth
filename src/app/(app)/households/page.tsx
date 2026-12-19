import { inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { householdMembers } from "@/db/schema";
import { getUserHouseholds, requireSession } from "@/lib/auth-guards";
import { HouseholdsClient } from "./households-client";

export default async function HouseholdsPage() {
  const session = await requireSession();
  const userHouseholds = await getUserHouseholds(session.user.id);
  const ids = userHouseholds.map((h) => h.id);

  const counts =
    ids.length > 0
      ? await db
          .select({
            householdId: householdMembers.householdId,
            count: sql<number>`count(*)::int`,
          })
          .from(householdMembers)
          .where(inArray(householdMembers.householdId, ids))
          .groupBy(householdMembers.householdId)
      : [];

  const countMap = new Map(counts.map((c) => [c.householdId, c.count]));

  return (
    <HouseholdsClient
      households={userHouseholds.map((h) => ({
        id: h.id,
        name: h.name,
        description: h.description,
        role: h.role,
        memberCount: countMap.get(h.id) ?? 1,
      }))}
    />
  );
}
