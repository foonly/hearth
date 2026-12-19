import { Flame } from "lucide-react";
import Link from "next/link";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background p-4">
      <Link
        href="/"
        className="mb-6 flex items-center gap-2.5 text-2xl font-bold tracking-tight"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
          <Flame className="h-5 w-5" />
        </span>
        <span>Hearth</span>
      </Link>
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}
