"use client";

import { useQuery } from "convex/react";
import { ClipboardList, Info, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { EligibilityStamp } from "@/components/opportunities/eligibility-stamp";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export function EligibilityReceipt({
  opportunity,
}: {
  opportunity: Doc<"opportunities">;
}) {
  const [expanded, setExpanded] = useState(false);
  const result = useQuery(api.eligibility.getForOpportunity, {
    opportunityId: opportunity._id,
  });

  if (result === undefined) {
    return (
      <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
        <div className="flex items-center gap-2 mb-3">
          <ClipboardList className="size-5 shrink-0 text-muted-foreground" />
          <h2 className="font-display text-xl font-bold tracking-tight text-foreground">
            Eligibility
          </h2>
        </div>
        <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-border bg-card/50">
          <span className="font-mono text-[11px] text-muted-foreground">
            Assessing…
          </span>
        </div>
      </section>
    );
  }

  const assessment = result;
  if (!assessment) {
    return (
      <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
        <div className="flex items-center gap-2 mb-3">
          <ClipboardList className="size-5 shrink-0 text-muted-foreground" />
          <h2 className="font-display text-xl font-bold tracking-tight text-foreground">
            Eligibility
          </h2>
        </div>
        <div className="rounded-xl border border-dashed border-border bg-card/50 p-6 text-center">
          <ShieldAlert className="mx-auto size-6 text-muted-foreground" />
          <p className="mt-3 font-display text-lg font-bold tracking-tight">
            Not yet assessed
          </p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Complete your profile to see whether you qualify for{" "}
            <span className="font-medium">{opportunity.title}</span> and why.
          </p>
          <a
            href="/onboarding?next=/opportunities"
            className="inline-flex items-center justify-center rounded-xl border border-primary bg-primary text-primary-foreground px-4 py-2 text-sm font-semibold transition-colors hover:bg-primary/90"
          >
            Complete profile
          </a>
        </div>
      </section>
    );
  }

  const verdictStyles: Record<string, string> = {
    eligible: "text-eligible bg-eligible/5",
    potentially_eligible: "text-potentially-eligible bg-potentially-eligible/5",
    not_eligible: "text-not-eligible bg-not-eligible/5",
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <ClipboardList className="size-5 shrink-0 text-muted-foreground" />
          <h2 className="font-display text-xl font-bold tracking-tight text-foreground">
            Eligibility
          </h2>
        </div>
        <EligibilityStamp status={assessment.status} size="lg" showLabel />
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            Verdict
          </span>
          <span className={cn("font-bold", verdictStyles[assessment.status])}>
            {assessment.status.replace(/_/g, " ")}
          </span>
        </div>

        <div className="border border-border/60 rounded-xl bg-muted/40 p-3">
          <p className="text-sm leading-6">{verdictCopy(assessment)}</p>
          {assessment.relevanceReasons.length > 0 ? (
            <>
              <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                Why this match
              </p>
              <ul className="mt-1 space-y-1 text-sm leading-5">
                {assessment.relevanceReasons.map((reason) => (
                  <li key={reason} className="flex gap-2">
                    <span className="mt-0.5 size-3 shrink-0 text-muted-foreground">
                      <span aria-hidden>•</span>
                    </span>
                    {reason}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => setExpanded((x) => !x)}
          className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted"
          aria-expanded={expanded}
        >
          {expanded ? (
            <Info className="size-4" rotate={180} />
          ) : (
            <Info className="size-4" />
          )}
          {expanded ? "Show criteria detail" : "Show criteria detail"}
        </button>

        {expanded && (
          <div className="mt-3 space-y-2">
            {assessment.checks.map((check) => (
              <div
                key={check.criterion}
                className="flex items-start gap-3 border-b border-dashed border-border/40 pb-2 last:border-0"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                    {check.criterion}
                  </p>
                  <p className="leading-6">{check.requirement}</p>
                  {check.userValue ? (
                    <p className="font-medium text-foreground">
                      {check.userValue}
                    </p>
                  ) : null}
                </div>
                <span
                  className={cn(
                    "shrink-0 font-mono text-[10px] font-bold",
                    verdictStyles[check.result],
                  )}
                >
                  {check.result}
                </span>
              </div>
            ))}
            {assessment.missingInfo.length > 0 ? (
              <div className="border-l-2 border-potentially-eligible bg-potentially-eligible/5 pl-3 pt-2 pb-1">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-potentially-eligible">
                  Missing information
                </p>
                <ul className="mt-1 space-y-1 text-sm leading-5 text-muted-foreground">
                  {assessment.missingInfo.map((item) => (
                    <li key={item} className="flex gap-2">
                      <span className="mt-0.5 size-3 shrink-0 text-muted-foreground">
                        <span aria-hidden>•</span>
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        )}

        <div className="mt-3 flex items-center gap-2 border-t border-border/40 pt-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            Engine
          </span>
          <span className="font-mono text-[10px] text-muted-foreground">
            v{assessment.engineVersion}
          </span>
          <span className="font-mono text-[10px] text-muted-foreground">·</span>
          <span className="font-mono text-[10px] text-muted-foreground">
            {formatDateTime(assessment.assessedAt)}
          </span>
        </div>
      </div>
    </section>
  );
}

function verdictCopy(assessment: {
  status: string;
  missingInfo: string[];
}): string {
  if (assessment.status === "eligible") {
    return "You meet the stated hard criteria for this opportunity.";
  }
  if (assessment.status === "potentially_eligible") {
    return "You appear to fit, but some criteria could not be confirmed from your profile yet. Verify them on the official source before applying.";
  }
  return "A stated requirement is not met by your current profile. You can still apply, but eligibility is unlikely.";
}
