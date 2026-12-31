"use client";

import { MapPin } from "lucide-react";
import Link from "next/link";
import { CategoryChip } from "@/components/opportunities/category-chip";
import { DeadlineChip } from "@/components/opportunities/deadline-chip";
import { EligibilityStamp } from "@/components/opportunities/eligibility-stamp";
import { SaveButton } from "@/components/opportunities/save-button";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { stageMeta } from "@/lib/applications/stages";
import { fundingLabel, locationLine } from "@/lib/opportunities/category-ui";
import { cn } from "@/lib/utils";

export interface OpportunityPresentationProps {
  opportunity: Doc<"opportunities">;
  eligibilityStatus?: string | null;
  saved?: boolean;
  applicationId?: Id<"applications"> | null;
  applicationStage?: string | null;
}

export function OpportunityCard({
  opportunity,
  eligibilityStatus,
  saved,
  applicationId,
  applicationStage,
}: OpportunityPresentationProps) {
  return (
    <article className="group relative flex h-full flex-col rounded-3xl border border-border bg-card p-5 shadow-soft transition-all duration-200 hover:-translate-y-1 hover:border-primary/30 hover:shadow-float">
      <Link
        href={`/opportunities/${opportunity.slug}`}
        className="absolute inset-0 z-0 rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
        aria-label={`View ${opportunity.title}`}
      />

      <div className="flex items-start justify-between gap-2">
        <CategoryChip category={opportunity.category} withIcon />
        <EligibilityStamp status={eligibilityStatus} size="sm" />
      </div>

      <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
        {opportunity.organization}
      </p>
      <h3 className="mt-1 line-clamp-2 font-display text-[19px] leading-snug font-bold tracking-tight text-foreground transition-colors group-hover:text-primary">
        {opportunity.title}
      </h3>
      <p className="mt-2 line-clamp-2 text-[13px] leading-6 text-muted-foreground">
        {opportunity.summary}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center rounded-lg bg-muted/70 px-2 py-1 text-[11px] font-semibold text-foreground/70">
          {fundingLabel(opportunity.fundingType)}
        </span>
        <span className="inline-flex min-w-0 items-center gap-1 rounded-lg bg-muted/70 px-2 py-1 text-[11px] font-medium text-muted-foreground">
          <MapPin className="size-3 shrink-0" />
          <span className="truncate">{locationLine(opportunity)}</span>
        </span>
      </div>

      <div className="mt-auto pt-4">
        <div className="flex items-center justify-between gap-2 border-t border-border/70 pt-3.5">
          <DeadlineChip opportunity={opportunity} />
          <div className="relative z-20 flex items-center gap-2">
            {applicationId && applicationStage ? (
              <Link
                href={`/applications/${applicationId}`}
                className={cn(
                  "inline-flex items-center rounded-full px-2.5 py-1 text-[10.5px] font-bold tracking-wide uppercase transition-opacity hover:opacity-80",
                  stageMeta(applicationStage).badge,
                )}
              >
                {stageMeta(applicationStage).label}
              </Link>
            ) : null}
            <SaveButton opportunityId={opportunity._id} saved={saved} />
          </div>
        </div>
      </div>
    </article>
  );
}
