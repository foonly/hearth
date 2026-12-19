import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { pinboardNotes, user } from "@/db/schema";
import { requireHouseholdMember } from "@/lib/auth-guards";
import { PinboardClient } from "./pinboard-client";

export default async function PinboardPage({
  params,
}: {
  params: Promise<{ householdId: string }>;
}) {
  const { householdId } = await params;
  const { household } = await requireHouseholdMember(householdId);

  const rows = await db
    .select({
      id: pinboardNotes.id,
      title: pinboardNotes.title,
      noteType: pinboardNotes.noteType,
      content: pinboardNotes.content,
      checklistItems: pinboardNotes.checklistItems,
      category: pinboardNotes.category,
      color: pinboardNotes.color,
      isPinned: pinboardNotes.isPinned,
      showOnDashboard: pinboardNotes.showOnDashboard,
      updatedByName: user.name,
      updatedAt: pinboardNotes.updatedAt,
    })
    .from(pinboardNotes)
    .leftJoin(user, eq(pinboardNotes.updatedBy, user.id))
    .where(eq(pinboardNotes.householdId, householdId))
    .orderBy(desc(pinboardNotes.isPinned), desc(pinboardNotes.updatedAt));

  return (
    <PinboardClient
      householdId={householdId}
      householdName={household.name}
      notes={rows.map((r) => ({
        ...r,
        checklistItems: r.checklistItems ?? [],
        updatedAt: r.updatedAt.toISOString(),
      }))}
    />
  );
}
