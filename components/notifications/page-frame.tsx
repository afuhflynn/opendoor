import Link from "next/link";
import type { ReactNode } from "react";
import { NotificationBell } from "./notification-bell";

export function NotificationPageFrame({
  label,
  title,
  description,
  children,
}: {
  label: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="grain min-h-screen bg-background px-4 py-8 sm:px-6 md:px-10 md:py-10">
      <div className="mx-auto w-full max-w-4xl min-w-0 space-y-8">
        <header className="space-y-4 border-b border-border pb-6">
          <div className="flex items-center justify-between gap-2 sm:gap-3">
            <p className="hidden font-mono text-xs text-muted-foreground sm:block">
              {label}
            </p>
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <Link
                href="/dashboard"
                className="text-secondary underline-offset-4 hover:underline"
              >
                Dashboard
              </Link>
              <Link
                href="/watch"
                className="text-secondary underline-offset-4 hover:underline"
              >
                Watch
              </Link>
              <Link
                href="/settings/notifications"
                className="text-secondary underline-offset-4 hover:underline"
              >
                Settings
              </Link>
              <NotificationBell />
            </div>
          </div>
          <h1 className="font-display text-4xl tracking-tight sm:text-5xl">
            {title}
          </h1>
          <p className="max-w-[68ch] text-sm leading-6 text-muted-foreground">
            {description}
          </p>
        </header>
        {children}
      </div>
    </main>
  );
}
