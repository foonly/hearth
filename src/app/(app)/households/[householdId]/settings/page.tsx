import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { householdInvites, householdMembers, user } from "@/db/schema";
import { requireHouseholdMember } from "@/lib/auth-guards";
import { HouseholdSettingsClient } from "./household-settings-client";

export default async function HouseholdSettingsPage({
  params,
}: {
  params: Promise<{ householdId: string }>;
}) {
  const { householdId } = await params;
  const { session, membership, household } =
    await requireHouseholdMember(householdId);

  const members = await db
    .select({
      userId: user.id,
      name: user.name,
      email: user.email,
      role: householdMembers.role,
    })
    .from(householdMembers)
    .innerJoin(user, eq(householdMembers.userId, user.id))
    .where(eq(householdMembers.householdId, householdId))
    .orderBy(user.name);

  const activeInvites = await db
    .select()
    .from(householdInvites)
    .where(
      and(
        eq(householdInvites.householdId, householdId),
        isNull(householdInvites.revokedAt)
      )
    )
    .orderBy(desc(householdInvites.createdAt));

  return (
    <HouseholdSettingsClient
      household={{
        id: household.id,
        name: household.name,
        description: household.description,
        enabledModules: household.enabledModules,
      }}
      currentUserId={session.user.id}
      currentRole={membership.role}
      members={members}
      invites={activeInvites.map((inv) => ({
        id: inv.id,
        code: inv.code,
        role: inv.role,
        useCount: inv.useCount,
        maxUses: inv.maxUses,
        expiresAt: inv.expiresAt ? inv.expiresAt.toISOString() : null,
      }))}
    />
  );
}
