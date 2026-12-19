import Link from "next/link";
import { eq } from "drizzle-orm";
import { Home } from "lucide-react";
import { db } from "@/db";
import { householdInvites, households } from "@/db/schema";
import { getSession } from "@/lib/auth-guards";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { InviteAcceptButton } from "./invite-accept-button";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const session = await getSession();

  const [row] = await db
    .select({
      invite: householdInvites,
      household: households,
    })
    .from(householdInvites)
    .innerJoin(households, eq(householdInvites.householdId, households.id))
    .where(eq(householdInvites.code, code))
    .limit(1);

  if (!row) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Invite not found</CardTitle>
          <CardDescription>
            This invite link doesn&apos;t exist or may have been mistyped.
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Link href="/dashboard" className="w-full">
            <Button variant="outline" className="w-full">
              Go to Dashboard
            </Button>
          </Link>
        </CardFooter>
      </Card>
    );
  }

  const { invite, household } = row;
  const isInvalid =
    Boolean(invite.revokedAt) ||
    Boolean(invite.expiresAt && invite.expiresAt < new Date()) ||
    Boolean(invite.maxUses !== null && invite.useCount >= invite.maxUses);

  if (isInvalid) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Invite no longer valid</CardTitle>
          <CardDescription>
            This invite to <strong>{household.name}</strong> has expired, been
            revoked, or reached its usage limit.
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Link href="/dashboard" className="w-full">
            <Button variant="outline" className="w-full">
              Go to Dashboard
            </Button>
          </Link>
        </CardFooter>
      </Card>
    );
  }

  const redirectPath = `/invite/${encodeURIComponent(code)}`;

  return (
    <Card>
      <CardHeader className="text-center">
        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <Home className="h-6 w-6" />
        </div>
        <CardTitle>Join {household.name}</CardTitle>
        <CardDescription>
          You&apos;ve been invited to join this household as a{" "}
          <span className="font-medium capitalize">{invite.role}</span>.
        </CardDescription>
      </CardHeader>
      {household.description && (
        <CardContent>
          <p className="rounded-lg bg-secondary/60 p-3 text-center text-sm text-muted-foreground">
            {household.description}
          </p>
        </CardContent>
      )}
      <CardFooter className="flex flex-col gap-2.5">
        {session ? (
          <InviteAcceptButton code={code} />
        ) : (
          <>
            <Link
              href={`/register?redirect=${encodeURIComponent(redirectPath)}`}
              className="w-full"
            >
              <Button className="w-full">Create Account &amp; Join</Button>
            </Link>
            <Link
              href={`/login?redirect=${encodeURIComponent(redirectPath)}`}
              className="w-full"
            >
              <Button variant="outline" className="w-full">
                Sign In to Join
              </Button>
            </Link>
          </>
        )}
      </CardFooter>
    </Card>
  );
}
