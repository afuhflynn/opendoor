"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { api } from "@/convex/_generated/api";
import { externalHref } from "@/lib/notifications/timing";

function Results() {
  const drop = useQuery(api.notificationSettings.matchDrop, {});
  const ref = useRef<HTMLElement>(null);
  const deliveredAt = drop?.deliveredAt;
  useEffect(() => {
    if (deliveredAt && window.location.hash === "#match-drop") {
      ref.current?.scrollIntoView({ block: "start" });
    }
  }, [deliveredAt]);
  if (!drop) return null;
  return (
    <section
      ref={ref}
      id="match-drop"
      aria-labelledby="match-drop-heading"
      className="scroll-mt-6 border border-border bg-card p-5 sm:p-6"
    >
      <p className="font-mono text-xs text-muted-foreground">
        01. Your 24-hour match drop
      </p>
      <h2
        id="match-drop-heading"
        className="mt-2 font-display text-3xl tracking-tight"
      >
        {drop.matches.length ? "Selected for your profile" : "No matches yet"}
      </h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        {drop.matches.length
          ? `Checked ${drop.checked} opportunities against your profile.`
          : "We checked " +
            drop.checked +
            " opportunities; nothing fits yet. Browse the full list or update your profile."}
      </p>
      {drop.matches.length > 0 ? (
        <ul className="mt-4 divide-y divide-border">
          {drop.matches.map((match) => {
            const url = externalHref(match.sourceUrl ?? undefined);
            return (
              <li
                key={match.opportunityId}
                className="py-4 first:pt-0 last:pb-0"
              >
                <p className="font-mono text-xs text-muted-foreground">
                  {match.organization}
                </p>
                <h3 className="mt-1 font-display text-xl break-words">
                  {match.title}
                </h3>
                {match.status !== "published" ? (
                  <p className="mt-1 text-sm text-muted-foreground">
                    This opportunity has changed since your match drop. Check
                    its source for current details.
                  </p>
                ) : null}
                {match.reasons.length > 0 ? (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-muted-foreground">
                    {match.reasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                ) : null}
                <div className="mt-2 flex flex-wrap items-center gap-4 text-sm">
                  {match.deadlineAt !== undefined ? (
                    <span className="font-mono text-xs text-muted-foreground">
                      Deadline:{" "}
                      {new Date(match.deadlineAt).toISOString().slice(0, 10)}
                    </span>
                  ) : null}
                  {url ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-secondary underline-offset-4 hover:underline"
                    >
                      View official source
                    </a>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <Link
          href="/opportunities"
          className="mt-4 inline-block text-sm text-secondary underline"
        >
          Browse opportunities
        </Link>
      )}
    </section>
  );
}

export function MatchDropResults() {
  if (!process.env.NEXT_PUBLIC_CONVEX_URL) return null;
  return <Results />;
}
