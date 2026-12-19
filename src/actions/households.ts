"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  DEFAULT_HOUSEHOLD_MODULES,
  householdInvites,
  householdMembers,
  households,
  type HouseholdModule,
  type HouseholdRole,
} from "@/db/schema";
import {
  requireHouseholdAdmin,
  requireHouseholdMember,
  requireSessionForAction,
} from "@/lib/auth-guards";

const createHouseholdSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  description: z.string().trim().max(300).optional(),
});

const updateHouseholdSchema = z.object({
  householdId: z.string().uuid(),
  name: z.string().trim().min(1, "Name is required").max(80),
  description: z.string().trim().max(300).optional(),
  enabledModules: z
    .array(z.enum(["chores", "dinners", "pinboard"]))
    .min(1, "At least one module must be enabled"),
});

export async function createHouseholdAction(input: {
  name: string;
  description?: string;
}) {
  const session = await requireSessionForAction();
  const parsed = createHouseholdSchema.parse(input);

  const created = await db.transaction(async (tx) => {
    const [household] = await tx
      .insert(households)
      .values({
        name: parsed.name,
        description: parsed.description || null,
        enabledModules: DEFAULT_HOUSEHOLD_MODULES,
        createdBy: session.user.id,
      })
      .returning();

    await tx.insert(householdMembers).values({
      householdId: household.id,
      userId: session.user.id,
      role: "owner",
    });

    return household;
  });

  revalidatePath("/dashboard");
  revalidatePath("/households");
  return { success: true as const, household: created };
}

export async function updateHouseholdAction(input: {
  householdId: string;
  name: string;
  description?: string;
  enabledModules: HouseholdModule[];
}) {
  const parsed = updateHouseholdSchema.parse(input);
  await requireHouseholdAdmin(parsed.householdId, { forAction: true });

  await db
    .update(households)
    .set({
      name: parsed.name,
      description: parsed.description || null,
      enabledModules: parsed.enabledModules,
      updatedAt: new Date(),
    })
    .where(eq(households.id, parsed.householdId));

  revalidatePath("/dashboard");
  revalidatePath("/households");
  revalidatePath(`/households/${parsed.householdId}/settings`);
  return { success: true as const };
}

export async function createInviteAction(input: {
  householdId: string;
  role?: "admin" | "member";
  expiresInDays?: number | null;
  maxUses?: number | null;
}) {
  const { session } = await requireHouseholdAdmin(input.householdId, {
    forAction: true,
  });

  const code = crypto.randomBytes(6).toString("base64url");
  const expiresAt =
    input.expiresInDays && input.expiresInDays > 0
      ? new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000)
      : null;

  const [invite] = await db
    .insert(householdInvites)
    .values({
      householdId: input.householdId,
      code,
      role: input.role ?? "member",
      createdBy: session.user.id,
      expiresAt,
      maxUses: input.maxUses && input.maxUses > 0 ? input.maxUses : null,
    })
    .returning();

  revalidatePath(`/households/${input.householdId}/settings`);
  return { success: true as const, invite };
}

export async function revokeInviteAction(input: {
  householdId: string;
  inviteId: string;
}) {
  await requireHouseholdAdmin(input.householdId, { forAction: true });

  await db
    .update(householdInvites)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(householdInvites.id, input.inviteId),
        eq(householdInvites.householdId, input.householdId)
      )
    );

  revalidatePath(`/households/${input.householdId}/settings`);
  return { success: true as const };
}

export async function acceptInviteAction(code: string) {
  const session = await requireSessionForAction();
  const trimmedCode = code.trim();
  if (!trimmedCode) {
    return { success: false as const, error: "Invite code is required." };
  }

  const [invite] = await db
    .select()
    .from(householdInvites)
    .where(eq(householdInvites.code, trimmedCode))
    .limit(1);

  if (!invite) {
    return { success: false as const, error: "Invite link not found." };
  }
  if (invite.revokedAt) {
    return { success: false as const, error: "This invite has been revoked." };
  }
  if (invite.expiresAt && invite.expiresAt < new Date()) {
    return { success: false as const, error: "This invite has expired." };
  }
  if (invite.maxUses !== null && invite.useCount >= invite.maxUses) {
    return {
      success: false as const,
      error: "This invite has reached its usage limit.",
    };
  }

  const [existing] = await db
    .select()
    .from(householdMembers)
    .where(
      and(
        eq(householdMembers.householdId, invite.householdId),
        eq(householdMembers.userId, session.user.id)
      )
    )
    .limit(1);

  if (existing) {
    return {
      success: true as const,
      householdId: invite.householdId,
      alreadyMember: true,
    };
  }

  await db.transaction(async (tx) => {
    await tx.insert(householdMembers).values({
      householdId: invite.householdId,
      userId: session.user.id,
      role: invite.role,
    });
    await tx
      .update(householdInvites)
      .set({ useCount: sql`${householdInvites.useCount} + 1` })
      .where(eq(householdInvites.id, invite.id));
  });

  revalidatePath("/dashboard");
  revalidatePath("/households");
  revalidatePath(`/households/${invite.householdId}/settings`);
  return {
    success: true as const,
    householdId: invite.householdId,
    alreadyMember: false,
  };
}

export async function updateMemberRoleAction(input: {
  householdId: string;
  memberUserId: string;
  role: HouseholdRole;
}) {
  const { membership } = await requireHouseholdAdmin(input.householdId, {
    forAction: true,
  });

  if (input.role === "owner" && membership.role !== "owner") {
    throw new Error("Only an owner can grant the owner role.");
  }

  await db
    .update(householdMembers)
    .set({ role: input.role })
    .where(
      and(
        eq(householdMembers.householdId, input.householdId),
        eq(householdMembers.userId, input.memberUserId)
      )
    );

  revalidatePath(`/households/${input.householdId}/settings`);
  return { success: true as const };
}

export async function removeMemberAction(input: {
  householdId: string;
  memberUserId: string;
}) {
  const { session } = await requireHouseholdAdmin(input.householdId, {
    forAction: true,
  });

  if (input.memberUserId === session.user.id) {
    throw new Error("Use 'Leave household' to remove yourself.");
  }

  const [target] = await db
    .select()
    .from(householdMembers)
    .where(
      and(
        eq(householdMembers.householdId, input.householdId),
        eq(householdMembers.userId, input.memberUserId)
      )
    )
    .limit(1);

  if (target?.role === "owner") {
    throw new Error("Cannot remove a household owner.");
  }

  await db
    .delete(householdMembers)
    .where(
      and(
        eq(householdMembers.householdId, input.householdId),
        eq(householdMembers.userId, input.memberUserId)
      )
    );

  revalidatePath(`/households/${input.householdId}/settings`);
  return { success: true as const };
}

export async function leaveHouseholdAction(householdId: string) {
  const { session, membership } = await requireHouseholdMember(householdId, {
    forAction: true,
  });

  if (membership.role === "owner") {
    const owners = await db
      .select()
      .from(householdMembers)
      .where(
        and(
          eq(householdMembers.householdId, householdId),
          eq(householdMembers.role, "owner")
        )
      );
    if (owners.length <= 1) {
      return {
        success: false as const,
        error:
          "You are the only owner. Promote another member to owner before leaving.",
      };
    }
  }

  await db
    .delete(householdMembers)
    .where(
      and(
        eq(householdMembers.householdId, householdId),
        eq(householdMembers.userId, session.user.id)
      )
    );

  revalidatePath("/dashboard");
  revalidatePath("/households");
  return { success: true as const };
}
