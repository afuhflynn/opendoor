import { Suspense } from "react";
import { DiscoveryView } from "@/components/opportunities/discovery-view";
import { OpportunityListSkeleton } from "@/components/shared/state-views";

export const metadata = { title: "Opportunities" };

export default function OpportunitiesPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <div className="h-28 animate-pulse rounded-3xl bg-card/70" />
          <div className="h-12 animate-pulse rounded-2xl bg-card/70" />
          <OpportunityListSkeleton rows={7} />
        </div>
      }
    >
      <DiscoveryView />
    </Suspense>
  );
}
