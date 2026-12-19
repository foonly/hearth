import Link from "next/link";
import { and, asc, desc, eq, inArray, lte } from "drizzle-orm";
import { format } from "date-fns";
import {
  CheckSquare,
  ChefHat,
  Home,
  Pin,
  Plus,
  UtensilsCrossed,
} from "lucide-react";
import { db } from "@/db";
import {
  chores,
  DEFAULT_PERSONAL_MODULES,
  dinnerPlans,
  meals,
  pinboardNotes,
  user,
  weightEntries,
  workoutSessions,
  workoutTemplates,
} from "@/db/schema";
import { getUserHouseholds, requireSession } from "@/lib/auth-guards";
import { computeWeightStats } from "@/lib/domain/weight";
import { computeActivitySummary } from "@/lib/domain/workouts";
import type { WeightUnit } from "@/lib/domain/units";
import { getTodayDateString } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DashboardChoreList } from "./dashboard-chore-list";
import { QuickWeightCard } from "./quick-weight-card";
import { TodayActivityCard } from "./today-activity-card";

export default async function DashboardPage() {
  const session = await requireSession();
  const today = getTodayDateString();
  const userHouseholds = await getUserHouseholds(session.user.id);
  const householdIds = userHouseholds.map((h) => h.id);
  const householdNameMap = new Map(userHouseholds.map((h) => [h.id, h.name]));

  // Fetch current user preferences
  const [profile] = await db
    .select()
    .from(user)
    .where(eq(user.id, session.user.id))
    .limit(1);

  const unit: WeightUnit =
    profile?.weightUnit === "lbs" ? "lbs" : "kg";
  const personalModules =
    profile?.enabledPersonalModules ?? DEFAULT_PERSONAL_MODULES;
  const showWorkouts = personalModules.includes("workouts");
  const showWeight = personalModules.includes("weight");
  const hasPersonalColumn = showWorkouts || showWeight;

  // Fetch due/overdue chores across all user households
  const dueChores =
    householdIds.length > 0
      ? await db
          .select({
            id: chores.id,
            householdId: chores.householdId,
            title: chores.title,
            nextDueDate: chores.nextDueDate,
            assignedToUserId: chores.assignedToUserId,
            assigneeName: user.name,
          })
          .from(chores)
          .leftJoin(user, eq(chores.assignedToUserId, user.id))
          .where(
            and(
              inArray(chores.householdId, householdIds),
              eq(chores.isArchived, false),
              lte(chores.nextDueDate, today)
            )
          )
          .orderBy(asc(chores.nextDueDate), asc(chores.title))
      : [];

  // Fetch tonight's dinners across all user households
  const tonightDinners =
    householdIds.length > 0
      ? await db
          .select({
            householdId: dinnerPlans.householdId,
            customTitle: dinnerPlans.customTitle,
            mealName: meals.name,
            cookName: user.name,
            notes: dinnerPlans.notes,
          })
          .from(dinnerPlans)
          .leftJoin(meals, eq(dinnerPlans.mealId, meals.id))
          .leftJoin(user, eq(dinnerPlans.cookUserId, user.id))
          .where(
            and(
              inArray(dinnerPlans.householdId, householdIds),
              eq(dinnerPlans.date, today)
            )
          )
      : [];

  const dinnerByHousehold = new Map(
    tonightDinners.map((d) => [d.householdId, d])
  );

  // Fetch household pinboard notices marked for Today dashboard
  const dashboardNotices =
    householdIds.length > 0
      ? await db
          .select({
            id: pinboardNotes.id,
            householdId: pinboardNotes.householdId,
            title: pinboardNotes.title,
            noteType: pinboardNotes.noteType,
            content: pinboardNotes.content,
            checklistItems: pinboardNotes.checklistItems,
            category: pinboardNotes.category,
          })
          .from(pinboardNotes)
          .where(
            and(
              inArray(pinboardNotes.householdId, householdIds),
              eq(pinboardNotes.showOnDashboard, true)
            )
          )
          .orderBy(desc(pinboardNotes.updatedAt))
          .limit(6)
      : [];

  // Fetch recent weight entries & workout activity
  const [recentWeights, recentWorkouts, userTemplates] = await Promise.all([
    db
      .select({
        date: weightEntries.date,
        weightKg: weightEntries.weightKg,
      })
      .from(weightEntries)
      .where(eq(weightEntries.userId, session.user.id))
      .orderBy(desc(weightEntries.date))
      .limit(60),
    db
      .select({
        date: workoutSessions.date,
        points: workoutSessions.points,
        templateId: workoutSessions.templateId,
      })
      .from(workoutSessions)
      .where(eq(workoutSessions.userId, session.user.id))
      .orderBy(desc(workoutSessions.date))
      .limit(120),
    db
      .select()
      .from(workoutTemplates)
      .where(
        and(
          eq(workoutTemplates.userId, session.user.id),
          eq(workoutTemplates.isArchived, false)
        )
      )
      .orderBy(asc(workoutTemplates.name)),
  ]);

  const weightStats = computeWeightStats(recentWeights, profile?.goalWeightKg);
  const todayWeight = recentWeights.find((w) => w.date === today) ?? null;

  const workoutMode = profile?.workoutMode === "full" ? "full" : "simple";
  const activitySummary = computeActivitySummary(
    recentWorkouts,
    today,
    profile?.dailyActivityPointGoal,
    profile?.weeklyActivityPointGoal ?? 15
  );
  const todayDow = new Date().getDay();
  const todayScheduledWorkouts = userTemplates
    .filter((t) => (t.scheduledDaysOfWeek ?? []).includes(todayDow))
    .map((t) => ({
      id: t.id,
      name: t.name,
      category: t.category,
      defaultPoints: t.defaultPoints,
      defaultDurationMinutes: t.defaultDurationMinutes,
    }));
  const completedTemplateIdsToday = recentWorkouts
    .filter((w) => w.date === today && w.templateId != null)
    .map((w) => w.templateId as string);

  const formattedToday = format(new Date(), "EEEE, MMMM d");

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Good day, {session.user.name.split(" ")[0]}
          </h1>
          <p className="text-sm text-muted-foreground">{formattedToday}</p>
        </div>
        <Link href="/households">
          <Button variant="outline" size="sm">
            <Plus className="h-4 w-4" />
            New / Join Household
          </Button>
        </Link>
      </div>

      {userHouseholds.length === 0 && (
        <Card className="border-dashed">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Home className="h-5 w-5 text-primary" />
              Get started with your first household
            </CardTitle>
            <CardDescription>
              Create a household to share chores and weekly dinner plans with
              family or roommates, or join an existing one with an invite code.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/households">
              <Button>Create or Join Household</Button>
            </Link>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left 2 columns (or full width if no personal modules enabled) */}
        <div
          className={
            hasPersonalColumn ? "space-y-6 lg:col-span-2" : "space-y-6 lg:col-span-3"
          }
        >
          {dashboardNotices.length > 0 && (
            <Card className="border-amber-300/70 bg-amber-50/40 dark:border-amber-800/60 dark:bg-amber-950/20">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2">
                  <Pin className="h-4 w-4 text-primary" />
                  Pinned Notices
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3 sm:grid-cols-2">
                  {dashboardNotices.map((notice) => {
                    const items = notice.checklistItems ?? [];
                    const checkedCount = items.filter((i) => i.checked).length;
                    return (
                      <Link
                        key={notice.id}
                        href={`/households/${notice.householdId}/pinboard`}
                        className="rounded-lg border border-border bg-card p-3 transition-colors hover:border-primary/60"
                      >
                        <p className="text-[11px] font-medium text-muted-foreground">
                          {householdNameMap.get(notice.householdId)} •{" "}
                          <span className="capitalize">{notice.category}</span>
                        </p>
                        <p className="mt-0.5 font-semibold text-sm">
                          {notice.title}
                        </p>
                        {notice.noteType === "note" && notice.content && (
                          <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-xs text-muted-foreground">
                            {notice.content}
                          </p>
                        )}
                        {notice.noteType === "checklist" && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            Checklist: {checkedCount}/{items.length} checked
                          </p>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <CheckSquare className="h-4 w-4 text-primary" />
                Due &amp; Overdue Chores
              </CardTitle>
              <CardDescription>
                Tasks needing attention across your households today
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DashboardChoreList
                chores={dueChores.map((c) => ({
                  ...c,
                  householdName: householdNameMap.get(c.householdId) ?? "",
                }))}
                currentUserId={session.user.id}
                today={today}
              />
            </CardContent>
          </Card>

          {/* Tonight's Dinners */}
          {userHouseholds.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2">
                  <UtensilsCrossed className="h-4 w-4 text-primary" />
                  Tonight&apos;s Dinner
                </CardTitle>
                <CardDescription>
                  Planned meals across your households
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3 sm:grid-cols-2">
                  {userHouseholds.map((h) => {
                    const dinner = dinnerByHousehold.get(h.id);
                    const title = dinner?.mealName || dinner?.customTitle;
                    return (
                      <Link
                        key={h.id}
                        href={`/households/${h.id}/dinners`}
                        className="group rounded-lg border border-border p-3.5 transition-colors hover:border-primary/60 hover:bg-secondary/40"
                      >
                        <p className="text-xs font-medium text-muted-foreground">
                          {h.name}
                        </p>
                        {title ? (
                          <>
                            <p className="mt-1 font-semibold group-hover:text-primary">
                              {title}
                            </p>
                            {dinner?.cookName && (
                              <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                                <ChefHat className="h-3.5 w-3.5" />
                                Cooking: {dinner.cookName}
                              </p>
                            )}
                          </>
                        ) : (
                          <p className="mt-1 text-sm italic text-muted-foreground">
                            Not planned yet — click to pick a meal
                          </p>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right column: Personal Activity & Quick Weight */}
        {hasPersonalColumn && (
          <div className="space-y-6">
            {showWorkouts && (
              <TodayActivityCard
                mode={workoutMode}
                today={today}
                todayPoints={activitySummary.todayPoints}
                weekPoints={activitySummary.weekPoints}
                dailyGoal={activitySummary.dailyGoal}
                weeklyGoal={activitySummary.weeklyGoal}
                weeklyStreak={activitySummary.weeklyStreak}
                todayScheduled={todayScheduledWorkouts}
                completedTemplateIdsToday={completedTemplateIdsToday}
                topPresets={userTemplates.map((t) => ({
                  id: t.id,
                  name: t.name,
                  category: t.category,
                  defaultPoints: t.defaultPoints,
                  defaultDurationMinutes: t.defaultDurationMinutes,
                }))}
              />
            )}
            {showWeight && (
              <QuickWeightCard
                today={today}
                unit={unit}
                todayWeightKg={todayWeight?.weightKg ?? null}
                latestWeightKg={weightStats.latestWeightKg}
                change7dKg={weightStats.change7dKg}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
