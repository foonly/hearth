import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  choreCompletions,
  chores,
  householdMembers,
  user,
} from "@/db/schema";
import { requireHouseholdMember } from "@/lib/auth-guards";
import { getTodayDateString } from "@/lib/utils";
import { ChoresClient } from "./chores-client";

export default async function ChoresPage({
  params,
}: {
  params: Promise<{ householdId: string }>;
}) {
  const { householdId } = await params;
  const { household } = await requireHouseholdMember(householdId);
  const today = getTodayDateString();

  const [choreRows, completionRows, memberRows] = await Promise.all([
    db
      .select({
        id: chores.id,
        title: chores.title,
        description: chores.description,
        recurrenceType: chores.recurrenceType,
        recurrenceInterval: chores.recurrenceInterval,
        recurrenceDaysOfWeek: chores.recurrenceDaysOfWeek,
        assignedToUserId: chores.assignedToUserId,
        assigneeName: user.name,
        nextDueDate: chores.nextDueDate,
        isArchived: chores.isArchived,
      })
      .from(chores)
      .leftJoin(user, eq(chores.assignedToUserId, user.id))
      .where(eq(chores.householdId, householdId))
      .orderBy(asc(chores.nextDueDate), asc(chores.title)),

    db
      .select({
        id: choreCompletions.id,
        choreTitle: chores.title,
        completedByName: user.name,
        completedAt: choreCompletions.completedAt,
        notes: choreCompletions.notes,
      })
      .from(choreCompletions)
      .innerJoin(chores, eq(choreCompletions.choreId, chores.id))
      .leftJoin(user, eq(choreCompletions.completedByUserId, user.id))
      .where(eq(choreCompletions.householdId, householdId))
      .orderBy(desc(choreCompletions.completedAt))
      .limit(30),

    db
      .select({
        id: user.id,
        name: user.name,
      })
      .from(householdMembers)
      .innerJoin(user, eq(householdMembers.userId, user.id))
      .where(eq(householdMembers.householdId, householdId))
      .orderBy(asc(user.name)),
  ]);

  return (
    <ChoresClient
      householdId={householdId}
      householdName={household.name}
      chores={choreRows}
      completions={completionRows.map((c) => ({
        ...c,
        completedAt: c.completedAt.toISOString(),
      }))}
      members={memberRows}
      today={today}
    />
  );
}
