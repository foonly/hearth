import { addDays, format, parseISO, startOfWeek } from "date-fns";
import { and, asc, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { dinnerPlans, householdMembers, meals, user } from "@/db/schema";
import { requireHouseholdMember } from "@/lib/auth-guards";
import { getTodayDateString } from "@/lib/utils";
import { DinnersClient } from "./dinners-client";

export default async function DinnersPage({
  params,
  searchParams,
}: {
  params: Promise<{ householdId: string }>;
  searchParams: Promise<{ week?: string }>;
}) {
  const { householdId } = await params;
  const { week } = await searchParams;
  const { household } = await requireHouseholdMember(householdId);
  const today = getTodayDateString();

  const anchorDate =
    week && /^\d{4}-\d{2}-\d{2}$/.test(week) ? parseISO(week) : new Date();
  const monday = startOfWeek(anchorDate, { weekStartsOn: 1 });
  const sunday = addDays(monday, 6);
  const weekStart = format(monday, "yyyy-MM-dd");
  const weekEnd = format(sunday, "yyyy-MM-dd");

  const [planRows, mealRows, memberRows] = await Promise.all([
    db
      .select({
        id: dinnerPlans.id,
        date: dinnerPlans.date,
        mealId: dinnerPlans.mealId,
        mealName: meals.name,
        customTitle: dinnerPlans.customTitle,
        cookUserId: dinnerPlans.cookUserId,
        cookName: user.name,
        notes: dinnerPlans.notes,
      })
      .from(dinnerPlans)
      .leftJoin(meals, eq(dinnerPlans.mealId, meals.id))
      .leftJoin(user, eq(dinnerPlans.cookUserId, user.id))
      .where(
        and(
          eq(dinnerPlans.householdId, householdId),
          gte(dinnerPlans.date, weekStart),
          lte(dinnerPlans.date, weekEnd)
        )
      )
      .orderBy(asc(dinnerPlans.date)),

    db
      .select({
        id: meals.id,
        name: meals.name,
        description: meals.description,
        recipeUrl: meals.recipeUrl,
        prepMinutes: meals.prepMinutes,
        tags: meals.tags,
      })
      .from(meals)
      .where(eq(meals.householdId, householdId))
      .orderBy(asc(meals.name)),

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
    <DinnersClient
      householdId={householdId}
      householdName={household.name}
      weekStart={weekStart}
      today={today}
      plans={planRows}
      meals={mealRows}
      members={memberRows}
    />
  );
}
