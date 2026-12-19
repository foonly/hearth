"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Copy,
  Link2,
  LogOut,
  Plus,
  Trash2,
  UserMinus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  createInviteAction,
  leaveHouseholdAction,
  removeMemberAction,
  revokeInviteAction,
  updateHouseholdAction,
  updateMemberRoleAction,
} from "@/actions/households";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { HouseholdModule, HouseholdRole } from "@/db/schema";

interface MemberItem {
  userId: string;
  name: string;
  email: string;
  role: HouseholdRole;
}

interface InviteItem {
  id: string;
  code: string;
  role: "admin" | "member";
  useCount: number;
  maxUses: number | null;
  expiresAt: string | null;
}

interface HouseholdSettingsClientProps {
  household: {
    id: string;
    name: string;
    description: string | null;
    enabledModules: HouseholdModule[];
  };
  currentUserId: string;
  currentRole: HouseholdRole;
  members: MemberItem[];
  invites: InviteItem[];
}

export function HouseholdSettingsClient({
  household,
  currentUserId,
  currentRole,
  members,
  invites,
}: HouseholdSettingsClientProps) {
  const router = useRouter();
  const isAdmin = currentRole === "owner" || currentRole === "admin";

  const [name, setName] = React.useState(household.name);
  const [description, setDescription] = React.useState(
    household.description ?? ""
  );
  const [modules, setModules] = React.useState<HouseholdModule[]>(
    household.enabledModules ?? ["chores", "dinners"]
  );
  const [savingDetails, setSavingDetails] = React.useState(false);

  const [inviteRole, setInviteRole] = React.useState<"member" | "admin">(
    "member"
  );
  const [inviteExpiresDays, setInviteExpiresDays] = React.useState("7");
  const [creatingInvite, setCreatingInvite] = React.useState(false);

  function toggleModule(mod: HouseholdModule) {
    setModules((prev) => {
      if (prev.includes(mod)) {
        if (prev.length === 1) {
          toast.error("At least one module must remain enabled.");
          return prev;
        }
        return prev.filter((m) => m !== mod);
      }
      return [...prev, mod];
    });
  }

  async function handleSaveDetails(e: React.FormEvent) {
    e.preventDefault();
    setSavingDetails(true);
    try {
      await updateHouseholdAction({
        householdId: household.id,
        name,
        description,
        enabledModules: modules,
      });
      toast.success("Household updated!");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSavingDetails(false);
    }
  }

  async function handleCreateInvite() {
    setCreatingInvite(true);
    try {
      const days = parseInt(inviteExpiresDays, 10);
      await createInviteAction({
        householdId: household.id,
        role: inviteRole,
        expiresInDays: Number.isNaN(days) ? null : days,
      });
      toast.success("Invite link created!");
      router.refresh();
    } catch {
      toast.error("Could not create invite.");
    } finally {
      setCreatingInvite(false);
    }
  }

  async function handleRevokeInvite(inviteId: string) {
    try {
      await revokeInviteAction({ householdId: household.id, inviteId });
      toast.success("Invite revoked");
      router.refresh();
    } catch {
      toast.error("Could not revoke invite.");
    }
  }

  function copyInviteLink(code: string) {
    const url = `${window.location.origin}/invite/${code}`;
    navigator.clipboard.writeText(url);
    toast.success("Invite link copied to clipboard!");
  }

  async function handleRoleChange(memberUserId: string, role: HouseholdRole) {
    try {
      await updateMemberRoleAction({
        householdId: household.id,
        memberUserId,
        role,
      });
      toast.success("Member role updated");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Role update failed.");
    }
  }

  async function handleRemoveMember(memberUserId: string, memberName: string) {
    if (!confirm(`Remove ${memberName} from ${household.name}?`)) return;
    try {
      await removeMemberAction({ householdId: household.id, memberUserId });
      toast.success(`Removed ${memberName}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not remove member.");
    }
  }

  async function handleLeave() {
    if (!confirm(`Leave ${household.name}?`)) return;
    try {
      const res = await leaveHouseholdAction(household.id);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(`Left ${household.name}`);
      router.push("/households");
      router.refresh();
    } catch {
      toast.error("Could not leave household.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          {household.name} — Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage household details, members, invite links, and enabled modules.
        </p>
      </div>

      {/* General details */}
      <Card>
        <CardHeader>
          <CardTitle>General &amp; Modules</CardTitle>
          <CardDescription>
            {isAdmin
              ? "Update household info and choose which trackers are active."
              : "Only household admins or owners can modify these settings."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveDetails} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="hs-name">Name</Label>
                <Input
                  id="hs-name"
                  disabled={!isAdmin}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Enabled Modules</Label>
                <div className="flex flex-wrap gap-2 pt-1">
                  {(["chores", "dinners", "pinboard"] as HouseholdModule[]).map((mod) => {
                    const active = modules.includes(mod);
                    return (
                      <button
                        key={mod}
                        type="button"
                        disabled={!isAdmin}
                        onClick={() => toggleModule(mod)}
                        className={`rounded-md border px-3 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer disabled:cursor-not-allowed ${
                          active
                            ? "border-primary bg-accent text-accent-foreground"
                            : "border-border bg-background text-muted-foreground"
                        }`}
                      >
                        {mod}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="hs-desc">Description</Label>
              <Textarea
                id="hs-desc"
                disabled={!isAdmin}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            {isAdmin && (
              <Button type="submit" disabled={savingDetails}>
                {savingDetails ? "Saving..." : "Save Changes"}
              </Button>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Invites */}
      {isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-primary" />
              Invite Links
            </CardTitle>
            <CardDescription>
              Share a link or code so family members can join this household.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="inv-role">Role</Label>
                <Select
                  id="inv-role"
                  value={inviteRole}
                  onChange={(e) =>
                    setInviteRole(e.target.value as "member" | "admin")
                  }
                  className="w-36"
                >
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inv-exp">Expires</Label>
                <Select
                  id="inv-exp"
                  value={inviteExpiresDays}
                  onChange={(e) => setInviteExpiresDays(e.target.value)}
                  className="w-40"
                >
                  <option value="1">24 hours</option>
                  <option value="7">7 days</option>
                  <option value="30">30 days</option>
                  <option value="0">Never</option>
                </Select>
              </div>
              <Button onClick={handleCreateInvite} disabled={creatingInvite}>
                <Plus className="h-4 w-4" />
                {creatingInvite ? "Generating..." : "Generate Invite"}
              </Button>
            </div>

            {invites.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No active invite links.
              </p>
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-border">
                {invites.map((inv) => (
                  <li
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-sm"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <code className="rounded bg-secondary px-2 py-0.5 font-mono text-xs">
                          {inv.code}
                        </code>
                        <Badge variant="outline" className="capitalize">
                          {inv.role}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Used {inv.useCount} time{inv.useCount === 1 ? "" : "s"}
                        {inv.expiresAt
                          ? ` • Expires ${inv.expiresAt.slice(0, 10)}`
                          : " • Never expires"}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => copyInviteLink(inv.code)}
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Copy Link
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRevokeInvite(inv.id)}
                        title="Revoke invite"
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {/* Members */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            Members ({members.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <ul className="divide-y divide-border rounded-lg border border-border">
            {members.map((m) => (
              <li
                key={m.userId}
                className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-3"
              >
                <div>
                  <p className="text-sm font-medium">
                    {m.name}{" "}
                    {m.userId === currentUserId && (
                      <span className="text-xs text-muted-foreground">(you)</span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">{m.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  {isAdmin && m.userId !== currentUserId && m.role !== "owner" ? (
                    <>
                      <Select
                        value={m.role}
                        onChange={(e) =>
                          handleRoleChange(
                            m.userId,
                            e.target.value as HouseholdRole
                          )
                        }
                        className="h-8 w-28 text-xs"
                      >
                        <option value="member">Member</option>
                        <option value="admin">Admin</option>
                        {currentRole === "owner" && (
                          <option value="owner">Owner</option>
                        )}
                      </Select>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveMember(m.userId, m.name)}
                        title="Remove member"
                      >
                        <UserMinus className="h-4 w-4 text-destructive" />
                      </Button>
                    </>
                  ) : (
                    <Badge variant="secondary" className="capitalize">
                      {m.role}
                    </Badge>
                  )}
                </div>
              </li>
            ))}
          </ul>

          <div className="pt-2">
            <Button variant="outline" size="sm" onClick={handleLeave}>
              <LogOut className="h-3.5 w-3.5" />
              Leave Household
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
