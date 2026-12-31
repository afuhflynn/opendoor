"use client";

import { useQuery } from "convex/react";
import { notFound } from "next/navigation";
import { ApplicationDetailView } from "@/components/applications/application-detail-view";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

export default function ClientDetailPage({
  applicationId,
}: {
  applicationId: string;
}) {
  const row = useQuery(api.applications.getMine, {
    applicationId: applicationId as Id<"applications">,
  });

  if (!row) {
    notFound();
  }

  return <ApplicationDetailView row={row} />;
}
