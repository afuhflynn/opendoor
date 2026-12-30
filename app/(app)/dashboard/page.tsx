import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { MatchDropCard } from "@/components/dashboard/match-drop-card";
import { MatchDropResults } from "@/components/notifications/match-drop-results";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { api } from "@/convex/_generated/api";
import { authServer } from "@/lib/auth-server";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const token = authServer
    ? await authServer.getToken().catch(() => null)
    : null;
  if (authServer && !token) {
    redirect("/sign-in?next=/dashboard");
  }

  const profile = authServer
    ? await authServer
        .fetchAuthQuery(api.profiles.getMine, {})
        .catch(() => null)
    : null;

  return (
    <main className="grain min-h-screen bg-background px-6 py-10 md:px-10">
      <div className="mx-auto max-w-5xl space-y-8">
        <header className="flex flex-col gap-4 border-b border-border/80 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
              OpenDoor / Dashboard
            </p>
            <h1 className="font-display text-4xl tracking-tight sm:text-5xl">
              {profile?.displayName
                ? `Welcome, ${profile.displayName.split(" ")[0]}.`
                : "Your opportunity desk"}
            </h1>
            <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
              Profile, matches, deadlines, and application progress in one
              place.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <NotificationBell />
            <a
              href="/watch"
              className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Watch
            </a>
            <a
              href="/profile"
              className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Profile
            </a>
            <SignOutButton />
          </div>
        </header>

        <section className="grid gap-4 md:grid-cols-3">
          <MatchDropCard
            firstMatchDropAt={profile?.firstMatchDropAt}
            onboardingCompletedAt={profile?.onboardingCompletedAt}
          />
          <div className="border border-border/80 bg-card p-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              Applications
            </p>
            <p className="mt-3 font-display text-2xl">0 in progress</p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Saved opportunities and pipeline stages will appear here.
            </p>
          </div>
          <div className="border border-border/80 bg-card p-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              Deadlines
            </p>
            <p className="mt-3 font-display text-2xl">No deadlines yet</p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Upcoming deadlines will be tracked after ingestion lands.
            </p>
          </div>
        </section>
        <MatchDropResults />
      </div>
    </main>
  );
}
