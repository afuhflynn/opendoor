"use client";

import { useMutation, useQuery } from "convex/react";
import { ArrowUpRight, Eye, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/components/notifications/settings-form";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { externalHref } from "@/lib/notifications/timing";
import { FIELD_LABELS } from "@/lib/research/diff";
import { cn } from "@/lib/utils";

function formatDate(value: number) {
  return new Date(value).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function SourceLink({ url }: { url: string | null }) {
  const safe = externalHref(url ?? undefined);
  if (!safe)
    return (
      <span className="text-xs text-muted-foreground">No source link</span>
    );
  return (
    <a
      href={safe}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-sm text-secondary underline-offset-4 hover:underline"
    >
      View source <ArrowUpRight className="size-3.5" aria-hidden="true" />
    </a>
  );
}

const labels = {
  minor: "Minor change",
  meaningful: "Updated",
  needs_review: "Review needed",
};

function ConnectedWatch() {
  const data = useQuery(api.watch.overview, {});
  const setWatch = useMutation(api.saved.setWatch);
  const review = useMutation(api.watch.reviewChange);
  const [checking, setChecking] = useState<string | null>(null);
  const [selected, setSelected] = useState<Id<"opportunities"> | null>(null);
  const [message, setMessage] = useState("");

  const loaded = data !== undefined;
  useEffect(() => {
    if (!loaded || !window.location.hash) return;
    const id = window.location.hash.slice(1);
    document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, [loaded]);

  async function check(opportunityId?: Id<"opportunities">) {
    setChecking(opportunityId ?? "all");
    setMessage("");
    try {
      const response = await fetch("/api/watch/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(opportunityId ? { opportunityId } : {}),
      });
      const body = (await response.json().catch(() => ({}))) as {
        message?: string;
        queued?: number;
      };
      const text =
        body.message ??
        (response.ok
          ? "Check queued."
          : "Could not check these sources. Try again later.");
      setMessage(
        response.ok && body.queued
          ? `${text} New changes will appear here automatically.`
          : text,
      );
    } catch {
      setMessage("Could not check these sources. Try again later.");
    } finally {
      setChecking(null);
    }
  }

  async function run(action: () => Promise<unknown>, success: string) {
    try {
      await action();
      toast.success(success);
    } catch (error) {
      toast.error(errorMessage(error, "Could not save this change."));
    }
  }

  if (data === undefined) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }
  if (!data.signedIn) {
    return (
      <p className="text-sm">
        <Link href="/sign-in?next=/watch" className="text-secondary underline">
          Sign in
        </Link>{" "}
        to watch opportunities.
      </p>
    );
  }
  if (data.items.length === 0) {
    return (
      <section className="border border-border bg-card px-6 py-12 text-center">
        <Eye className="mx-auto size-7 text-secondary" aria-hidden="true" />
        <h2 className="mt-3 font-display text-2xl">
          Nothing on your watch list yet
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
          Save an opportunity or start an application. We'll check its original
          source and record any changes here.
        </p>
        <Link
          href="/opportunities"
          className="mt-5 inline-flex text-sm font-medium text-secondary underline underline-offset-4"
        >
          Browse opportunities
        </Link>
      </section>
    );
  }

  const timeline = data.timeline.filter(
    (entry) => !selected || entry.opportunityId === selected,
  );

  return (
    <div className="space-y-10">
      <section aria-labelledby="watched-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="watched-heading" className="font-display text-2xl">
            01. Tracked opportunities
          </h2>
          <Button
            size="lg"
            disabled={checking !== null}
            onClick={() => check()}
          >
            <RefreshCw
              className={cn("size-4", checking === "all" && "animate-spin")}
              aria-hidden="true"
            />
            {checking === "all" ? "Checking..." : "Check all now"}
          </Button>
        </div>
        <output
          className={
            message
              ? "border border-border bg-accent/40 px-4 py-3 text-sm"
              : "sr-only"
          }
        >
          {message}
        </output>
        <ul className="grid gap-3 sm:grid-cols-2">
          {data.items.map((item) => (
            <li
              key={item.opportunityId}
              id={item.opportunityId}
              className="min-w-0 scroll-mt-6 border border-border bg-card p-4 target:border-primary"
            >
              <p className="font-mono text-xs break-words text-muted-foreground">
                {item.organization}
              </p>
              <h3 className="mt-1 font-display text-xl break-words">
                {item.title}
              </h3>
              <div className="mt-3 space-y-1 text-xs leading-5 text-muted-foreground">
                <p>
                  {item.deadlineAt
                    ? "Deadline: " +
                      new Date(item.deadlineAt).toLocaleDateString(undefined, {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                        timeZone: "UTC",
                      })
                    : "No fixed deadline"}
                </p>
                <p>
                  {item.checking
                    ? "Checking source..."
                    : item.lastCheckedAt
                      ? `Last checked ${formatDate(item.lastCheckedAt)}`
                      : "Not checked yet"}
                </p>
                {item.status === "needs_review" ? (
                  <p className="text-foreground">
                    A change is awaiting review.
                  </p>
                ) : null}
                {item.lastCheckError ? (
                  <p className="break-words text-destructive">
                    Last check failed: {item.lastCheckError}
                  </p>
                ) : null}
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                <SourceLink url={item.sourceUrl} />
                <Button
                  variant="outline"
                  size="lg"
                  disabled={
                    checking !== null || item.checking || !item.sourceUrl
                  }
                  onClick={() => check(item.opportunityId)}
                  aria-label={`Check now: ${item.title}`}
                >
                  <RefreshCw
                    className={cn(
                      "size-3.5",
                      checking === item.opportunityId && "animate-spin",
                    )}
                    aria-hidden="true"
                  />
                  Check now
                </Button>
              </div>
              <div className="mt-2">
                <label
                  htmlFor={`cadence-${item.opportunityId}`}
                  className="sr-only"
                >
                  Watch frequency for {item.title}
                </label>
                <select
                  id={`cadence-${item.opportunityId}`}
                  value={
                    item.watchEnabled ? (item.watchCadence ?? "daily") : "off"
                  }
                  onChange={(event) => {
                    const value = event.target.value;
                    void run(
                      () =>
                        setWatch({
                          opportunityId: item.opportunityId,
                          watchEnabled: value !== "off",
                          ...(value === "daily" || value === "weekly"
                            ? { watchCadence: value }
                            : {}),
                        }),
                      value === "off"
                        ? "Watching turned off."
                        : "Watch frequency saved.",
                    );
                  }}
                  className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <option value="daily">Watch daily</option>
                  <option value="weekly">Watch weekly</option>
                  <option value="off">Watching off</option>
                </select>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="timeline-heading" className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2 id="timeline-heading" className="font-display text-2xl">
            02. Change timeline
          </h2>
          <label className="min-w-0 sm:max-w-xs">
            <span className="sr-only">Filter timeline by opportunity</span>
            <select
              value={selected ?? ""}
              onChange={(e) =>
                setSelected(
                  (e.target.value || null) as Id<"opportunities"> | null,
                )
              }
              className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm"
            >
              <option value="">All opportunities</option>
              {data.items.map((item) => (
                <option key={item.opportunityId} value={item.opportunityId}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
        </div>
        {timeline.length === 0 ? (
          <p className="border border-dashed border-border p-6 text-sm text-muted-foreground">
            No changes recorded yet. When an official source changes, the before
            and after details will appear here.
          </p>
        ) : (
          <ol className="space-y-4 border-l border-border pl-4 sm:pl-6">
            {timeline.map((entry) => (
              <li
                key={entry.id}
                className="relative min-w-0 border border-border bg-card p-4 sm:p-5"
              >
                <span
                  aria-hidden="true"
                  className="absolute top-6 -left-[21px] size-2 rounded-full bg-primary sm:-left-[29px]"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <time
                    dateTime={new Date(entry.capturedAt).toISOString()}
                    className="font-mono text-xs text-muted-foreground"
                  >
                    {formatDate(entry.capturedAt)}
                  </time>
                  <span className="rounded-full border border-border bg-accent px-2.5 py-0.5 font-mono text-xs text-foreground">
                    {entry.reviewStatus === "pending"
                      ? "Awaiting review"
                      : entry.reviewStatus === "approved"
                        ? "Review approved"
                        : entry.reviewStatus === "rejected"
                          ? "Review rejected"
                          : entry.classification
                            ? labels[entry.classification]
                            : "Recorded"}
                  </span>
                </div>
                <h3 className="mt-2 font-display text-xl break-words">
                  <a
                    href={`#${entry.opportunityId}`}
                    className="hover:underline"
                  >
                    {entry.title}
                  </a>
                </h3>
                <p className="mt-1 text-sm leading-6 [overflow-wrap:anywhere] text-muted-foreground">
                  {entry.summary}
                </p>
                {entry.changedFields.length > 0 ? (
                  <div className="mt-4 space-y-3">
                    {entry.changedFields.map((change) => (
                      <div
                        key={change.field}
                        className="border border-border p-3"
                      >
                        <p className="mb-2 text-sm font-medium">
                          {FIELD_LABELS[change.field] ?? change.field}
                        </p>
                        <dl className="grid gap-3 sm:grid-cols-2">
                          <div className="min-w-0">
                            <dt className="font-mono text-xs text-muted-foreground">
                              Before
                            </dt>
                            <dd className="mt-1 text-sm leading-6 [overflow-wrap:anywhere]">
                              {change.previous ?? "Not stated"}
                            </dd>
                          </div>
                          <div className="min-w-0">
                            <dt className="font-mono text-xs text-muted-foreground">
                              {entry.reviewStatus === "pending"
                                ? "Proposed"
                                : entry.reviewStatus === "rejected"
                                  ? "Rejected value"
                                  : "After"}
                            </dt>
                            <dd className="mt-1 text-sm leading-6 font-medium [overflow-wrap:anywhere]">
                              {change.current ?? "Not stated"}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    ))}
                  </div>
                ) : null}
                {entry.reviewStatus === "pending" ? (
                  <div className="mt-4 space-y-2 bg-muted/40 p-3 text-sm leading-6">
                    <p>
                      This change has not been applied. OpenDoor is holding it
                      for review before notifying anyone.
                    </p>
                    {entry.reviewReasons.map((reason) => (
                      <p
                        key={reason}
                        className="text-muted-foreground [overflow-wrap:anywhere]"
                      >
                        {reason}
                      </p>
                    ))}
                    {data.isReviewer ? (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Button
                          onClick={() =>
                            run(
                              () =>
                                review({
                                  snapshotId: entry.id,
                                  decision: "approved",
                                }),
                              "Change approved.",
                            )
                          }
                        >
                          Approve change
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() =>
                            run(
                              () =>
                                review({
                                  snapshotId: entry.id,
                                  decision: "rejected",
                                }),
                              "Change rejected.",
                            )
                          }
                        >
                          Reject change
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ) : null}
                <div className="mt-4">
                  <SourceLink url={entry.sourceUrl} />
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

export function WatchTimeline() {
  if (!process.env.NEXT_PUBLIC_CONVEX_URL) {
    return (
      <p className="text-sm text-muted-foreground">
        Opportunity Watch is currently unavailable.
      </p>
    );
  }
  return <ConnectedWatch />;
}
