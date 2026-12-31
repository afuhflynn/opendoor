"use client";

import { useQuery } from "convex/react";
import { notFound } from "next/navigation";
import { OpportunityDetailView } from "@/components/opportunities/opportunity-detail-view";
import { api } from "@/convex/_generated/api";

export default function ClientDetailPage({ slug }: { slug: string }) {
  const opportunity = useQuery(api.opportunities.getBySlug, { slug });

  if (!opportunity) {
    notFound();
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 pt-5 pb-24 sm:px-6 md:px-8 lg:pt-8">
      <OpportunityDetailView initialOpportunity={opportunity} />
    </div>
  );
}
