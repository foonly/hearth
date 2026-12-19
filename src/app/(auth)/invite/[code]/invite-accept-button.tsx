"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { acceptInviteAction } from "@/actions/households";
import { Button } from "@/components/ui/button";

export function InviteAcceptButton({ code }: { code: string }) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);

  async function handleJoin() {
    setLoading(true);
    try {
      const res = await acceptInviteAction(code);
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      toast.success(
        res.alreadyMember
          ? "You are already a member of this household."
          : "Welcome to the household!"
      );
      router.push(`/households/${res.householdId}/chores`);
      router.refresh();
    } catch {
      toast.error("Could not accept invite.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button onClick={handleJoin} disabled={loading} className="w-full">
      {loading ? "Joining..." : "Join Household"}
    </Button>
  );
}
