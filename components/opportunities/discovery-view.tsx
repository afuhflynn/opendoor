"use client";

import { useConvexAuth, useQuery } from "convex/react";
import { Link2, SearchX } from "lucide-react";
import { useMemo } from "react";
import { useShellActions } from "@/components/app-shell/shell-context";
import { FilterBar } from "@/components/opportunities/filter-bar";
import { OpportunityCard } from "@/components/opportunities/opportunity-card";
import { OpportunityRow } from "@/components/opportunities/opportunity-row";
import { Pagination } from "@/components/opportunities/pagination";
import { useOpportunityFilters } from "@/components/opportunities/use-opportunity-filters";
import {
  EmptyState,
  OpportunityGridSkeleton,
  OpportunityListSkeleton,
} from "@/components/shared/state-views";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import {
  type AssessmentMap,
  countActiveFilters,
  filterOpportunities,
  paginate,
} from "@/lib/opportunities/filters";

export function DiscoveryView() {
  const { filters, update, setPage, reset } = useOpportunityFilters();
  const { isAuthenticated } = useConvexAuth();
  const { openSubmit } = useShellActions();

  const opportunities = useQuery(api.opportunities.list, { limit: 100 });
  const assessments = useQuery(api.eligibility.listMine, { limit: 100 });
  const savedRows = useQuery(api.saved.listMine);
  const applications = useQuery(api.applications.listMine);

  const assessmentMap: AssessmentMap = useMemo(
    () =>
      new Map(
        (assessments ?? []).map((row) => [
          row.assessment.opportunityId,
          {
            status: row.assessment.status,
            relevanceScore: row.assessment.relevanceScore,
          },
        ]),
      ),
    [assessments],
  );

  const savedMap = useMemo(
    () =>
      new Map(
        (savedRows ?? []).map((row) => [row.saved.opportunityId, row.saved]),
      ),
    [savedRows],
  );

  const applicationMap = useMemo(
    () =>
      new Map(
        (applications ?? []).map((row) => [
          row.application.opportunityId,
          row.application,
        ]),
      ),
    [applications],
  );

  const filtered = useMemo(
    () =>
      opportunities
        ? filterOpportunities(opportunities, filters, assessmentMap)
        : [],
    [opportunities, filters, assessmentMap],
  );

  const page = useMemo(
    () => paginate(filtered, filters.page),
    [filtered, filters.page],
  );

  const activeCount = countActiveFilters(filters);
  const loading = opportunities === undefined;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2.5">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
            OpenDoor / Discover
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight md:text-[2.75rem] md:leading-[1.05]">
            Find the doors actually open to you.
          </h1>
          <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
            Search verified and demo opportunities, filter by what matters, and
            see your deterministic eligibility verdict before you invest time
            applying.
          </p>
        </div>
        <Button
          onClick={openSubmit}
          size="lg"
          className="h-11 shrink-0 rounded-2xl px-5 text-[15px] font-semibold shadow-soft"
        >
          <Link2 className="size-[18px]" />
          Submit URL
        </Button>
      </header>

      <FilterBar
        filters={filters}
        onChange={update}
        onReset={reset}
        activeCount={activeCount}
        eligibilityAvailable={isAuthenticated}
      />

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {loading ? (
            "Loading the index…"
          ) : (
            <>
              <span className="font-bold text-foreground">
                {filtered.length}
              </span>{" "}
              {filtered.length === 1 ? "opportunity" : "opportunities"}
              {filters.q.trim() ? (
                <>
                  {" "}
                  matching{" "}
                  <span className="font-semibold text-foreground/80">
                    “{filters.q.trim()}”
                  </span>
                </>
              ) : null}
              {activeCount > 0 ? " with active filters" : ""}
            </>
          )}
        </p>
      </div>

      {loading ? (
        filters.view === "grid" ? (
          <OpportunityGridSkeleton count={6} />
        ) : (
          <OpportunityListSkeleton rows={7} />
        )
      ) : page.items.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No opportunities match those filters"
          body="Try widening the deadline window, removing a facet, or searching a broader term. You can also submit a specific opportunity URL for research."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {activeCount > 0 ? (
                <Button
                  variant="outline"
                  className="rounded-xl"
                  onClick={reset}
                >
                  Clear all filters
                </Button>
              ) : null}
              <Button className="rounded-xl" onClick={openSubmit}>
                <Link2 className="size-4" />
                Submit an opportunity URL
              </Button>
            </div>
          }
        />
      ) : filters.view === "grid" ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {page.items.map((opportunity) => {
            const application = applicationMap.get(opportunity._id);
            return (
              <OpportunityCard
                key={opportunity._id}
                opportunity={opportunity}
                eligibilityStatus={
                  assessmentMap.get(opportunity._id)?.status ?? null
                }
                saved={savedMap.has(opportunity._id)}
                applicationId={application?._id ?? null}
                applicationStage={application?.stage ?? null}
              />
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {page.items.map((opportunity) => {
            const application = applicationMap.get(opportunity._id);
            return (
              <OpportunityRow
                key={opportunity._id}
                opportunity={opportunity}
                eligibilityStatus={
                  assessmentMap.get(opportunity._id)?.status ?? null
                }
                saved={savedMap.has(opportunity._id)}
                applicationId={application?._id ?? null}
                applicationStage={application?.stage ?? null}
              />
            );
          })}
        </div>
      )}

      <Pagination
        page={page.page}
        totalPages={page.totalPages}
        onChange={setPage}
      />
    </div>
  );
}
