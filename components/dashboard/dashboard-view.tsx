"use client";

import { useQuery } from "convex/react";
import {
  ArrowRight,
  Bookmark,
  CalendarClock,
  CheckCircle2,
  Compass,
  FileText,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { MatchDropCard } from "@/components/dashboard/match-drop-card";
import { DeadlineChip } from "@/components/opportunities/deadline-chip";
import { EligibilityStamp } from "@/components/opportunities/eligibility-stamp";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { stageMeta } from "@/lib/applications/stages";
import { getDeadlineInfo } from "@/lib/opportunities/deadline";
import { calculateProfileCompleteness } from "@/lib/profile/completeness";
import { cn } from "@/lib/utils";

type Profile = Doc<"profiles">;

export function DashboardView({ profile }: { profile: Profile | null }) {
  const assessments = useQuery(api.eligibility.listMine, { limit: 6 });
  const applications = useQuery(api.applications.listMine);
  const saved = useQuery(api.saved.listMine);
  const opportunities = useQuery(api.opportunities.list, { limit: 100 });

  const completeness = useMemo(
    () =>
      profile
        ? calculateProfileCompleteness({
            displayName: profile.displayName,
            countryOfResidence: profile.countryOfResidence,
            nationality: profile.nationality,
            fieldOfStudy: profile.fieldOfStudy,
            careerGoals: profile.careerGoals,
            skills: profile.skills,
            interests: profile.interests,
            preferredCategories: profile.preferredCategories,
            preferredFunding: profile.preferredFunding,
            preferredLocations: profile.preferredLocations,
          })
        : 0,
    [profile],
  );

  const upcomingDeadlines = useMemo(() => {
    const opps = opportunities ?? [];
    const trackedIds = new Set<string>();
    (saved ?? []).forEach((row) => {
      trackedIds.add(row.opportunity._id);
    });
    (applications ?? []).forEach((row) => {
      if (row.opportunity) trackedIds.add(row.opportunity._id);
    });
    return opps
      .filter((opp) => trackedIds.has(opp._id) && opp.deadlineAt)
      .map((opp) => ({ opp, info: getDeadlineInfo(opp) }))
      .filter(({ info }) => info.tone !== "overdue" && info.tone !== "closed")
      .sort((a, b) => (a.opp.deadlineAt ?? 0) - (b.opp.deadlineAt ?? 0))
      .slice(0, 5);
  }, [opportunities, saved, applications]);

  const activeApplications = useMemo(
    () =>
      (applications ?? [])
        .filter(
          (row) =>
            row.application.stage !== "accepted" &&
            row.application.stage !== "rejected",
        )
        .slice(0, 4),
    [applications],
  );

  const recentDiscoveries = useMemo(
    () =>
      [...(opportunities ?? [])]
        .sort((a, b) => b.discoveredAt - a.discoveredAt)
        .slice(0, 4),
    [opportunities],
  );

  const topMatches = assessments ?? [];

  return (
    <div className="space-y-6">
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
            Your matches, deadlines, and applications in one place.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/opportunities"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold transition-colors hover:bg-muted"
          >
            <Compass className="size-4" /> Discover
          </Link>
          <Link
            href="/applications"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-soft transition-opacity hover:opacity-90"
          >
            <FileText className="size-4" /> Applications
          </Link>
        </div>
      </header>

      <section className="grid gap-4 lg:grid-cols-3">
        <MatchDropCard
          firstMatchDropAt={profile?.firstMatchDropAt}
          onboardingCompletedAt={profile?.onboardingCompletedAt}
        />

        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
              Profile strength
            </p>
            <Link
              href="/profile"
              className="text-xs font-semibold text-primary hover:underline"
            >
              Edit
            </Link>
          </div>
          <p className="mt-3 font-display text-3xl font-bold">
            {completeness}%
          </p>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-2 rounded-full bg-primary transition-all duration-500"
              style={{ width: `${completeness}%` }}
            />
          </div>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            {completeness >= 80
              ? "Strong profile — eligibility verdicts are reliable."
              : "Complete more of your profile for sharper eligibility and matches."}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            At a glance
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <GlanceStat
              icon={Bookmark}
              value={saved?.length ?? 0}
              label="Saved"
              href="/saved"
            />
            <GlanceStat
              icon={FileText}
              value={applications?.length ?? 0}
              label="Apps"
              href="/applications"
            />
            <GlanceStat
              icon={CalendarClock}
              value={upcomingDeadlines.length}
              label="Deadlines"
              href="/watch"
            />
          </div>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        {/* Recommended matches */}
        <div className="space-y-3">
          <SectionHeader
            icon={Sparkles}
            title="Recommended matches"
            actionHref="/opportunities"
            actionLabel="View index"
          />
          {assessments === undefined ? (
            <div className="space-y-2">
              {["m1", "m2", "m3"].map((key) => (
                <Skeleton key={key} className="h-24 w-full rounded-2xl" />
              ))}
            </div>
          ) : topMatches.length === 0 ? (
            <EmptyPanel
              title="No matches yet"
              body="Complete your profile and browse the index — eligibility and relevance appear here."
              href="/opportunities"
              cta="Browse opportunities"
            />
          ) : (
            <div className="space-y-2.5">
              {topMatches.map(({ assessment, opportunity }) =>
                opportunity ? (
                  <Link
                    key={assessment._id}
                    href={`/opportunities/${opportunity.slug}`}
                    className="group flex items-center gap-4 rounded-2xl border border-border bg-card p-4 shadow-soft transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-float"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <EligibilityStamp
                          status={assessment.status}
                          size="sm"
                        />
                        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                          {opportunity.organization}
                        </span>
                      </div>
                      <h3 className="mt-1 truncate font-display text-base font-bold tracking-tight group-hover:text-primary">
                        {opportunity.title}
                      </h3>
                      {assessment.relevanceReasons[0] ? (
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {assessment.relevanceReasons[0]}
                        </p>
                      ) : null}
                    </div>
                    <div className="hidden shrink-0 text-right sm:block">
                      <p className="font-display text-2xl font-bold text-primary">
                        {assessment.relevanceScore}
                      </p>
                      <p className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                        match
                      </p>
                    </div>
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                  </Link>
                ) : null,
              )}
            </div>
          )}
        </div>

        {/* Right column: deadlines + applications */}
        <div className="space-y-6">
          <div className="space-y-3">
            <SectionHeader
              icon={CalendarClock}
              title="Upcoming deadlines"
              actionHref="/watch"
              actionLabel="Watch"
            />
            <div className="rounded-2xl border border-border bg-card p-3 shadow-soft">
              {opportunities === undefined ||
              saved === undefined ||
              applications === undefined ? (
                <div className="space-y-2 p-2">
                  {["dl1", "dl2", "dl3"].map((key) => (
                    <Skeleton key={key} className="h-12 w-full rounded-xl" />
                  ))}
                </div>
              ) : upcomingDeadlines.length === 0 ? (
                <p className="px-2 py-6 text-center text-sm text-muted-foreground">
                  Save opportunities to track their deadlines here.
                </p>
              ) : (
                <ul className="divide-y divide-border/60">
                  {upcomingDeadlines.map(({ opp }) => (
                    <li key={opp._id}>
                      <Link
                        href={`/opportunities/${opp.slug}`}
                        className="flex items-center justify-between gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-muted/60"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold">
                            {opp.title}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {opp.organization}
                          </span>
                        </span>
                        <DeadlineChip opportunity={opp} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <SectionHeader
              icon={FileText}
              title="In progress"
              actionHref="/applications"
              actionLabel="Pipeline"
            />
            <div className="space-y-2">
              {applications === undefined ? (
                <div className="space-y-2">
                  {["a1", "a2"].map((key) => (
                    <Skeleton key={key} className="h-16 w-full rounded-2xl" />
                  ))}
                </div>
              ) : activeApplications.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-card/50 p-5 text-center text-sm text-muted-foreground">
                  No active applications.
                </div>
              ) : (
                activeApplications.map(({ application, opportunity }) => (
                  <Link
                    key={application._id}
                    href={`/applications/${application._id}`}
                    className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3.5 shadow-soft transition-colors hover:border-primary/30"
                  >
                    <span
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-xl",
                        stageMeta(application.stage).badge,
                      )}
                    >
                      <CheckCircle2 className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">
                        {opportunity?.title ?? "Application"}
                      </span>
                      <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                        {stageMeta(application.stage).label}
                      </span>
                    </span>
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Recent discoveries */}
      <section className="space-y-3">
        <SectionHeader
          icon={Compass}
          title="Recent discoveries"
          actionHref="/opportunities"
          actionLabel="Explore all"
        />
        {opportunities === undefined ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {["d1", "d2", "d3", "d4"].map((key) => (
              <Skeleton key={key} className="h-32 w-full rounded-2xl" />
            ))}
          </div>
        ) : recentDiscoveries.length === 0 ? (
          <EmptyPanel
            title="No opportunities indexed yet"
            body="When opportunities are published, the newest discoveries appear here."
            href="/opportunities"
            cta="Browse opportunities"
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {recentDiscoveries.map((opp) => (
              <Link
                key={opp._id}
                href={`/opportunities/${opp.slug}`}
                className="group flex flex-col rounded-2xl border border-border bg-card p-4 shadow-soft transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-float"
              >
                <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground">
                  {opp.organization}
                </span>
                <h3 className="mt-1 line-clamp-2 font-display text-[15px] font-bold leading-snug tracking-tight group-hover:text-primary">
                  {opp.title}
                </h3>
                <div className="mt-auto pt-3">
                  <DeadlineChip opportunity={opp} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function SectionHeader({
  icon: Icon,
  title,
  actionHref,
  actionLabel,
}: {
  icon: typeof Sparkles;
  title: string;
  actionHref: string;
  actionLabel: string;
}) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="flex items-center gap-2 font-display text-xl font-bold tracking-tight">
        <Icon className="size-5 text-primary" />
        {title}
      </h2>
      <Link
        href={actionHref}
        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
      >
        {actionLabel} <ArrowRight className="size-3" />
      </Link>
    </div>
  );
}

function GlanceStat({
  icon: Icon,
  value,
  label,
  href,
}: {
  icon: typeof Bookmark;
  value: number;
  label: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 transition-colors hover:bg-muted/70"
    >
      <Icon className="size-4 text-muted-foreground" />
      <span className="font-display text-2xl font-bold leading-none">
        {value}
      </span>
      <span className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
    </Link>
  );
}

function EmptyPanel({
  title,
  body,
  href,
  cta,
}: {
  title: string;
  body: string;
  href: string;
  cta: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-card/50 p-10 text-center">
      <p className="font-display text-lg font-bold">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-muted-foreground">
        {body}
      </p>
      <Link
        href={href}
        className="mt-4 inline-flex h-10 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-soft transition-opacity hover:opacity-90"
      >
        {cta}
      </Link>
    </div>
  );
}
