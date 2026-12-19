"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  CheckSquare,
  Dumbbell,
  Flame,
  Home,
  LogOut,
  Menu,
  Moon,
  Pin,
  Plus,
  Scale,
  Settings,
  Sun,
  SunMedium,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { signOut } from "@/lib/auth-client";
import { cn, getInitials } from "@/lib/utils";
import type {
  HouseholdModule,
  HouseholdRole,
  PersonalModule,
} from "@/db/schema";

export interface NavHousehold {
  id: string;
  name: string;
  role: HouseholdRole;
  enabledModules: HouseholdModule[];
}

interface AppShellProps {
  user: {
    id: string;
    name: string;
    email: string;
  };
  households: NavHousehold[];
  enabledPersonalModules: PersonalModule[];
  children: React.ReactNode;
}

export function AppShell({
  user,
  households,
  enabledPersonalModules,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  async function handleSignOut() {
    await signOut();
    toast.success("Signed out");
    router.push("/login");
    router.refresh();
  }

  function toggleTheme() {
    const current = resolvedTheme ?? theme;
    setTheme(current === "dark" ? "light" : "dark");
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex h-14 items-center justify-between border-b border-border px-4">
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 text-lg font-bold tracking-tight"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
            <Flame className="h-4 w-4" />
          </span>
          <span>Hearth</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-md p-1 text-muted-foreground hover:bg-secondary lg:hidden cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        {/* Primary */}
        <div className="space-y-1">
          <Link
            href="/dashboard"
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              pathname === "/dashboard"
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground"
            )}
          >
            <SunMedium className="h-4 w-4" />
            Today
          </Link>
        </div>

        {/* Households */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Households
            </span>
            <Link
              href="/households"
              className="rounded p-0.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
              title="Manage or add households"
            >
              <Plus className="h-3.5 w-3.5" />
            </Link>
          </div>

          {households.length === 0 ? (
            <Link
              href="/households"
              className="mx-1 flex items-center gap-2 rounded-lg border border-dashed border-border px-3 py-2 text-xs text-muted-foreground hover:border-primary hover:text-foreground"
            >
              <Plus className="h-3.5 w-3.5" />
              Create or join a household
            </Link>
          ) : (
            <div className="space-y-3">
              {households.map((h) => {
                const modules = h.enabledModules ?? ["chores", "dinners"];
                const base = `/households/${h.id}`;
                return (
                  <div key={h.id} className="space-y-0.5">
                    <div className="flex items-center justify-between px-3 py-1">
                      <span className="flex items-center gap-2 truncate text-xs font-semibold text-foreground">
                        <Home className="h-3.5 w-3.5 shrink-0 text-primary" />
                        <span className="truncate">{h.name}</span>
                      </span>
                      <Link
                        href={`${base}/settings`}
                        className={cn(
                          "rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground",
                          pathname === `${base}/settings` && "text-primary"
                        )}
                        title={`${h.name} settings`}
                      >
                        <Settings className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                    <div className="ml-3 space-y-0.5 border-l border-border pl-2.5">
                      {modules.includes("chores") && (
                        <Link
                          href={`${base}/chores`}
                          className={cn(
                            "flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm transition-colors",
                            pathname === `${base}/chores`
                              ? "bg-accent font-medium text-accent-foreground"
                              : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                          )}
                        >
                          <CheckSquare className="h-3.5 w-3.5" />
                          Chores
                        </Link>
                      )}
                      {modules.includes("dinners") && (
                        <Link
                          href={`${base}/dinners`}
                          className={cn(
                            "flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm transition-colors",
                            pathname === `${base}/dinners`
                              ? "bg-accent font-medium text-accent-foreground"
                              : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                          )}
                        >
                          <UtensilsCrossed className="h-3.5 w-3.5" />
                          Dinners
                        </Link>
                      )}
                      {modules.includes("pinboard") && (
                        <Link
                          href={`${base}/pinboard`}
                          className={cn(
                            "flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm transition-colors",
                            pathname === `${base}/pinboard`
                              ? "bg-accent font-medium text-accent-foreground"
                              : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                          )}
                        >
                          <Pin className="h-3.5 w-3.5" />
                          Pinboard
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <Link
            href="/households"
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
              pathname === "/households"
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground"
            )}
          >
            <Home className="h-3.5 w-3.5" />
            All Households
          </Link>
        </div>

        {/* Personal */}
        {enabledPersonalModules.length > 0 && (
          <div className="space-y-1.5">
            <div className="px-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Personal
              </span>
            </div>
            {enabledPersonalModules.includes("workouts") && (
              <Link
                href="/personal/workouts"
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  pathname === "/personal/workouts"
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                <Dumbbell className="h-4 w-4" />
                Activity &amp; Workouts
              </Link>
            )}
            {enabledPersonalModules.includes("weight") && (
              <Link
                href="/personal/weight"
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  pathname === "/personal/weight"
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                <Scale className="h-4 w-4" />
                Weight &amp; Metrics
              </Link>
            )}
          </div>
        )}
      </nav>

      {/* Footer */}
      <div className="border-t border-border p-3 space-y-2">
        <div className="flex items-center gap-1">
          <Link
            href="/settings"
            className={cn(
              "flex flex-1 items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm transition-colors",
              pathname === "/settings"
                ? "bg-accent font-medium text-accent-foreground"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground"
            )}
          >
            <Settings className="h-4 w-4" />
            Settings
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
            title="Toggle light/dark mode"
            aria-label="Toggle light/dark mode"
          >
            {mounted && resolvedTheme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-lg bg-secondary/60 px-2.5 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
              {getInitials(user.name)}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium">{user.name}</p>
              <p className="truncate text-[11px] text-muted-foreground">
                {user.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-destructive cursor-pointer"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-border bg-card lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-card/95 px-4 backdrop-blur-xs lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary cursor-pointer"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <Link
          href="/dashboard"
          className="flex items-center gap-2 text-base font-bold"
        >
          <Flame className="h-4 w-4 text-primary" />
          Hearth
        </Link>
        <button
          type="button"
          onClick={toggleTheme}
          className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary cursor-pointer"
          aria-label="Toggle theme"
        >
          {mounted && resolvedTheme === "dark" ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>
      </header>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-10 w-72 border-r border-border bg-card shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main content */}
      <main className="lg:pl-64">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </div>
      </main>
    </div>
  );
}
