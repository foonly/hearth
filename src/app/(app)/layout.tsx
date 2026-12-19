import { eq } from "drizzle-orm";
import { AppShell } from "@/components/layout/app-shell";
import { db } from "@/db";
import { DEFAULT_PERSONAL_MODULES, user } from "@/db/schema";
import { getUserHouseholds, requireSession } from "@/lib/auth-guards";

export default async function ProtectedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireSession();
  const [households, [profile]] = await Promise.all([
    getUserHouseholds(session.user.id),
    db
      .select({
        name: user.name,
        enabledPersonalModules: user.enabledPersonalModules,
      })
      .from(user)
      .where(eq(user.id, session.user.id))
      .limit(1),
  ]);

  return (
    <AppShell
      user={{
        id: session.user.id,
        name: profile?.name ?? session.user.name,
        email: session.user.email,
      }}
      households={households.map((h) => ({
        id: h.id,
        name: h.name,
        role: h.role,
        enabledModules: h.enabledModules,
      }))}
      enabledPersonalModules={
        profile?.enabledPersonalModules ?? DEFAULT_PERSONAL_MODULES
      }
    >
      {children}
    </AppShell>
  );
}
