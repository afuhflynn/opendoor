"use client";

import { ArrowUpRight, MapPin } from "lucide-react";
import Link from "next/link";
import { CategoryChip } from "@/components/opportunities/category-chip";
import { DeadlineChip } from "@/components/opportunities/deadline-chip";
import { EligibilityStamp } from "@/components/opportunities/eligibility-stamp";
import { SaveButton } from "@/components/opportunities/save-button";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { stageMeta } from "@/lib/applications/stages";
import { fundingLabel, locationLine } from "@/lib/opportunities/category-ui";
import { cn } from "@/lib/utils";

export interface OpportunityRowProps {
  opportunity: Doc<"opportunities">;
  eligibilityStatus?: string | null;
  saved?: boolean;
  applicationId?: Id<"applications"> | null;
  applicationStage?: string | null;
}

export function OpportunityRow({
  opportunity,
  eligibilityStatus,
  saved,
  applicationId,
  applicationStage,
}: OpportunityRowProps) {
  return (
    <article className="group relative flex items-center gap-3 rounded-2xl border border-border bg-card p-4 shadow-soft transition-all duration-150 hover:border-primary/30 sm:gap-4 sm:p-5">
      <Link
        href={`/opportunities/${opportunity.slug}`}
        className="absolute inset-0 z-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
        aria-label={`View ${opportunity.title}`}
      />

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <CategoryChip category={opportunity.category} />
          <span className="truncate font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            {opportunity.organization}
          </span>
        </div>
        <h3 className="mt-1.5 truncate font-display text-base font-bold tracking-tight text-foreground transition-colors group-hover:text-primary sm:text-lg">
          {opportunity.title}
        </h3>
        <p className="mt-0.5 hidden truncate text-[13px] leading-5 text-muted-foreground sm:block">
          {opportunity.summary}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-muted-foreground">
          <span className="inline-flex min-w-0 items-center gap-1">
            <MapPin className="size-3 shrink-0" />
            <span className="truncate">{locationLine(opportunity)}</span>
          </span>
          <span className="font-bold text-foreground/55">
            {fundingLabel(opportunity.fundingType)}
          </span>
          <span className="md:hidden">
            <DeadlineChip opportunity={opportunity} />
          </span>
        </div>
      </div>

      <div className="hidden shrink-0 md:block">
        <DeadlineChip opportunity={opportunity} />
      </div>

      <div className="hidden w-40 shrink-0 justify-center sm:flex">
        <EligibilityStamp status={eligibilityStatus} size="sm" />
      </div>

      <div className="relative z-20 flex shrink-0 items-center gap-1.5">
        {applicationId && applicationStage ? (
          <Link
            href={`/applications/${applicationId}`}
            className={cn(
              "hidden items-center rounded-full px-2.5 py-1 text-[10.5px] font-bold tracking-wide uppercase transition-opacity hover:opacity-80 md:inline-flex",
              stageMeta(applicationStage).badge,
            )}
          >
            {stageMeta(applicationStage).label}
          </Link>
        ) : null}
        <SaveButton opportunityId={opportunity._id} saved={saved} />
        <ArrowUpRight className="hidden size-4 text-muted-foreground transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary sm:block" />
      </div>
    </article>
  );
}
