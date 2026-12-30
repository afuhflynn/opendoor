import Link from "next/link";
import { MatchDropCard } from "@/components/dashboard/match-drop-card";
import { requireOnboarded } from "@/lib/auth/guards";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const profile = await requireOnboarded("/dashboard");

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8">
      <header className="flex flex-col gap-4 border-b border-border/80 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
            OpenDoor / Dashboard
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
            {profile?.displayName
              ? `Welcome back, ${profile.displayName.split(" ")[0]}.`
              : "Your opportunity desk"}
          </h1>
          <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
            Profile, matches, deadlines, and application progress in one place.
          </p>
        </div>
        <Link
          href="/profile"
          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Edit profile
        </Link>
      </header>

      <section className="grid gap-4 md:grid-cols-3">
        <MatchDropCard
          firstMatchDropAt={profile?.firstMatchDropAt}
          onboardingCompletedAt={profile?.onboardingCompletedAt}
        />
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Applications
          </p>
          <p className="mt-3 font-display text-2xl font-bold">
            Pipeline coming online
          </p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Saved opportunities and application stages will appear here after
            the next slice.
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Deadlines
          </p>
          <p className="mt-3 font-display text-2xl font-bold">
            No deadlines yet
          </p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Upcoming deadlines from your saved opportunities will surface here.
          </p>
        </div>
      </section>
    </div>
  );
}
