import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { householdMembers, households } from "@/db/schema";

export async function getSession() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  return session;
}

export async function requireSession(redirectTo?: string) {
  const session = await getSession();
  if (!session) {
    const loginUrl = redirectTo
      ? `/login?redirect=${encodeURIComponent(redirectTo)}`
      : "/login";
    redirect(loginUrl);
  }
  return session;
}

export async function requireSessionForAction() {
  const session = await getSession();
  if (!session) {
    throw new Error("Unauthorized: Please sign in.");
  }
  return session;
}

export async function getUserHouseholds(userId: string) {
  const rows = await db
    .select({
      household: households,
      role: householdMembers.role,
      joinedAt: householdMembers.joinedAt,
    })
    .from(householdMembers)
    .innerJoin(households, eq(householdMembers.householdId, households.id))
    .where(eq(householdMembers.userId, userId))
    .orderBy(households.name);

  return rows.map((r) => ({
    ...r.household,
    role: r.role,
    joinedAt: r.joinedAt,
  }));
}

export async function requireHouseholdMember(
  householdId: string,
  options?: { forAction?: boolean }
) {
  const session = options?.forAction
    ? await requireSessionForAction()
    : await requireSession();

  const [row] = await db
    .select({
      membership: householdMembers,
      household: households,
    })
    .from(householdMembers)
    .innerJoin(households, eq(householdMembers.householdId, households.id))
    .where(
      and(
        eq(householdMembers.householdId, householdId),
        eq(householdMembers.userId, session.user.id)
      )
    )
    .limit(1);

  if (!row) {
    if (options?.forAction) {
      throw new Error("Forbidden: You are not a member of this household.");
    }
    redirect("/households");
  }

  return {
    session,
    membership: row.membership,
    household: row.household,
  };
}

export async function requireHouseholdAdmin(
  householdId: string,
  options?: { forAction?: boolean }
) {
  const result = await requireHouseholdMember(householdId, options);
  if (
    result.membership.role !== "owner" &&
    result.membership.role !== "admin"
  ) {
    if (options?.forAction) {
      throw new Error("Forbidden: Admin or owner role required.");
    }
    redirect(`/households/${householdId}/chores`);
  }
  return result;
}
