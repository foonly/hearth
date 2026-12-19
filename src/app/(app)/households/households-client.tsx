"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckSquare,
  Home,
  KeyRound,
  Pin,
  Plus,
  Settings,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { toast } from "sonner";
import {
  acceptInviteAction,
  createHouseholdAction,
} from "@/actions/households";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/textarea";
import type { HouseholdRole } from "@/db/schema";

interface HouseholdSummary {
  id: string;
  name: string;
  description: string | null;
  role: HouseholdRole;
  memberCount: number;
}

export function HouseholdsClient({
  households,
}: {
  households: HouseholdSummary[];
}) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = React.useState(false);
  const [joinOpen, setJoinOpen] = React.useState(false);

  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [inviteCode, setInviteCode] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await createHouseholdAction({ name, description });
      toast.success(`Created "${res.household.name}"`);
      setName("");
      setDescription("");
      setCreateOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not create household."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    // Allow pasting full invite URL or raw code
    const raw = inviteCode.trim();
    const extractedCode = raw.includes("/invite/")
      ? raw.split("/invite/").pop()?.split(/[?#]/)[0] ?? raw
      : raw;

    setSubmitting(true);
    try {
      const res = await acceptInviteAction(extractedCode);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(
        res.alreadyMember
          ? "You are already a member of this household."
          : "Joined household!"
      );
      setInviteCode("");
      setJoinOpen(false);
      router.push(`/households/${res.householdId}/chores`);
      router.refresh();
    } catch {
      toast.error("Could not join household.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Households</h1>
          <p className="text-sm text-muted-foreground">
            Create or join shared spaces for family, roommates, or vacation homes.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setJoinOpen(true)}>
            <KeyRound className="h-4 w-4" />
            Join with Code
          </Button>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            New Household
          </Button>
        </div>
      </div>

      {households.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Home className="mb-3 h-10 w-10 text-muted-foreground/60" />
            <h2 className="text-lg font-semibold">No households yet</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Start by creating your first household or entering an invite code
              shared by a family member.
            </p>
            <div className="mt-5 flex gap-2">
              <Button variant="outline" onClick={() => setJoinOpen(true)}>
                Join with Code
              </Button>
              <Button onClick={() => setCreateOpen(true)}>
                Create Household
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {households.map((h) => (
            <Card key={h.id} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="flex items-center gap-2">
                    <Home className="h-4 w-4 text-primary" />
                    {h.name}
                  </CardTitle>
                  <Badge variant="secondary" className="capitalize">
                    {h.role}
                  </Badge>
                </div>
                {h.description && (
                  <CardDescription>{h.description}</CardDescription>
                )}
              </CardHeader>
              <CardContent>
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Users className="h-3.5 w-3.5" />
                  {h.memberCount} {h.memberCount === 1 ? "member" : "members"}
                </p>
              </CardContent>
              <CardFooter className="flex flex-wrap gap-2 border-t border-border pt-4">
                <Link href={`/households/${h.id}/chores`}>
                  <Button variant="outline" size="sm">
                    <CheckSquare className="h-3.5 w-3.5" />
                    Chores
                  </Button>
                </Link>
                <Link href={`/households/${h.id}/dinners`}>
                  <Button variant="outline" size="sm">
                    <UtensilsCrossed className="h-3.5 w-3.5" />
                    Dinners
                  </Button>
                </Link>
                <Link href={`/households/${h.id}/pinboard`}>
                  <Button variant="outline" size="sm">
                    <Pin className="h-3.5 w-3.5" />
                    Pinboard
                  </Button>
                </Link>
                <Link href={`/households/${h.id}/settings`} className="ml-auto">
                  <Button variant="ghost" size="icon" title="Settings">
                    <Settings className="h-4 w-4" />
                  </Button>
                </Link>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {/* Create Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create a Household"
        description="A shared space for chores, dinner planning, and more."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="h-name">Household Name</Label>
            <Input
              id="h-name"
              required
              placeholder="e.g., The Rivera Home, Lake Cabin"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="h-desc">Description (optional)</Label>
            <Textarea
              id="h-desc"
              placeholder="Notes about this household..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Creating..." : "Create Household"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Join Modal */}
      <Modal
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        title="Join a Household"
        description="Paste an invite link or code shared by a household admin."
      >
        <form onSubmit={handleJoin} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="invite-code">Invite Code or Link</Label>
            <Input
              id="invite-code"
              required
              placeholder="Paste invite link or code"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setJoinOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Joining..." : "Join Household"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
