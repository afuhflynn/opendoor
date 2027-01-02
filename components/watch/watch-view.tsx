"use client";

import { useQuery } from "convex/react";
import { Bell, Eye, GitBranch, History, RefreshCw } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/shared/state-views";
import { api } from "@/convex/_generated/api";
import { formatDateTime, relativeTime } from "@/lib/format";

export function WatchView() {
  const overview = useQuery(api.watch.listOverview);
  const changes = useQuery(api.watch.listChanges, { limit: 50 });

  const watchedCount = overview?.length ?? 0;
  const changeCount = changes?.length ?? 0;

  return (
    <div className="space-y-8">
      <section className="grid gap-4 sm:grid-cols-3">
        <StatCard
          icon={Eye}
          label="Watched sources"
          value={watchedCount}
          loading={overview === undefined}
        />
        <StatCard
          icon={History}
          label="Recorded changes"
          value={changeCount}
          loading={changes === undefined}
        />
        <StatCard
          icon={RefreshCw}
          label="Refresh cadence"
          value="Daily / weekly"
          loading={false}
        />
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold tracking-tight">
          Watched opportunities
        </h2>
        {overview === undefined ? (
          <div className="space-y-2">
            {["w1", "w2", "w3"].map((key) => (
              <div
                key={key}
                className="h-20 animate-pulse rounded-2xl bg-card/70"
              />
            ))}
          </div>
        ) : overview.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="You aren’t watching anything yet"
            body="Open a saved opportunity and enable Watch. OpenDoor will compare the official source on each refresh and surface meaningful changes here."
            action={
              <Link
                href="/saved"
                className="inline-flex h-11 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-soft transition-opacity hover:opacity-90"
              >
                Go to Saved
              </Link>
            }
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {overview.map(({ saved, opportunity }) => (
              <article
                key={saved._id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-soft"
              >
                <div className="min-w-0">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                    {opportunity?.organization ?? "Unknown"}
                  </p>
                  {opportunity ? (
                    <Link
                      href={`/opportunities/${opportunity.slug}`}
                      className="mt-0.5 block truncate font-display text-base font-bold tracking-tight hover:text-primary"
                    >
                      {opportunity.title}
                    </Link>
                  ) : (
                    <p className="mt-0.5 font-display text-base font-bold">
                      Opportunity removed
                    </p>
                  )}
                  <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1 rounded-full bg-eligible/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-eligible">
                      <Bell className="size-3" /> {saved.watchCadence}
                    </span>
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold tracking-tight">
          Change history
        </h2>
        {changes === undefined ? (
          <div className="space-y-2">
            {["c1", "c2", "c3"].map((key) => (
              <div
                key={key}
                className="h-28 animate-pulse rounded-2xl bg-card/70"
              />
            ))}
          </div>
        ) : changes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card/50 p-10 text-center">
            <GitBranch className="mx-auto size-8 text-muted-foreground/50" />
            <p className="mt-3 font-display text-lg font-bold">
              No changes recorded yet
            </p>
            <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted-foreground">
              When a watched source changes — a deadline moves, eligibility
              updates, or the page is re-verified — the diff appears here.
            </p>
          </div>
        ) : (
          <ol className="relative space-y-3 border-l border-border pl-6">
            {changes.map(
              ({
                snapshot,
                opportunity,
              }: {
                snapshot: {
                  _id: string;
                  capturedAt: number;
                  changeSummary: string;
                  changedFields: Array<{ field: string; summary: string }>;
                };
                opportunity: { slug: string; title: string } | null;
              }) => (
                <li key={snapshot._id} className="relative">
                  <span
                    className="absolute -left-[27px] top-4 size-3 rounded-full border-2 border-background bg-primary"
                    aria-hidden
                  />
                  <article className="rounded-2xl border border-border bg-card p-4 shadow-soft">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {opportunity ? (
                        <Link
                          href={`/opportunities/${opportunity.slug}`}
                          className="font-display text-base font-bold tracking-tight hover:text-primary"
                        >
                          {opportunity.title}
                        </Link>
                      ) : (
                        <span className="font-display text-base font-bold">
                          Opportunity
                        </span>
                      )}
                      <time
                        className="font-mono text-[10px] uppercase tracking-wide text-muted-foreground"
                        title={formatDateTime(snapshot.capturedAt)}
                      >
                        {relativeTime(snapshot.capturedAt)}
                      </time>
                    </div>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      {snapshot.changeSummary}
                    </p>
                    {snapshot.changedFields.length > 0 && (
                      <ul className="mt-3 space-y-1.5">
                        {snapshot.changedFields.map(
                          (
                            change: {
                              field: string;
                              summary: string;
                              previous?: string;
                              current?: string;
                            },
                            i: number,
                          ) => (
                            <li
                              key={`${change.field}-${i}`}
                              className="rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-xs"
                            >
                              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/70">
                                {change.field}
                              </p>
                              <p className="mt-0.5 leading-5 text-muted-foreground">
                                {change.summary}
                              </p>
                              {(change.previous || change.current) && (
                                <div className="mt-1 grid gap-1 sm:grid-cols-2">
                                  {change.previous && (
                                    <span className="rounded bg-not-eligible/10 px-2 py-1 text-not-eligible line-through decoration-not-eligible/40">
                                      {change.previous}
                                    </span>
                                  )}
                                  {change.current && (
                                    <span className="rounded bg-eligible/10 px-2 py-1 text-eligible">
                                      {change.current}
                                    </span>
                                  )}
                                </div>
                              )}
                            </li>
                          ),
                        )}
                      </ul>
                    )}
                  </article>
                </li>
              ),
            )}
          </ol>
        )}
      </section>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  loading,
}: {
  icon: typeof Eye;
  label: string;
  value: number | string;
  loading: boolean;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className="size-4" />
        <p className="font-mono text-[10px] uppercase tracking-[0.18em]">
          {label}
        </p>
      </div>
      {loading ? (
        <div className="mt-3 h-8 w-16 animate-pulse rounded bg-muted" />
      ) : (
        <p className="mt-2 font-display text-3xl font-bold tracking-tight">
          {value}
        </p>
      )}
    </div>
  );
}
