"use client";

import { useMutation, useQuery } from "convex/react";
import {
  CheckCircle2,
  ExternalLink,
  Inbox,
  Loader2,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

function formatDeadline(deadlineAt?: number) {
  if (!deadlineAt) return "Deadline not stated";
  return new Date(deadlineAt).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function ReviewQueue() {
  const access = useQuery(api.review.reviewerStatus, {});
  const items = useQuery(
    api.review.listNeedsReview,
    access?.isReviewer ? {} : "skip",
  );
  const approve = useMutation(api.review.approve);
  const reject = useMutation(api.review.reject);
  const [pendingId, setPendingId] = useState<Id<"opportunities"> | null>(null);

  if (access === undefined) {
    return (
      <div className="space-y-4">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-40 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (!access.signedIn) {
    return (
      <div className="rounded-lg border border-border bg-surface p-10 text-center">
        <ShieldAlert className="mx-auto size-8 text-muted-foreground" />
        <h2 className="mt-3 font-display text-2xl">Sign in required</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          The review queue is available to signed-in reviewers.
        </p>
        <a
          href="/sign-in?next=/review"
          className={buttonVariants({ className: "mt-5" })}
        >
          Go to sign in
        </a>
      </div>
    );
  }

  if (!access.isReviewer) {
    return (
      <div className="rounded-lg border border-border bg-surface p-10 text-center">
        <ShieldAlert className="mx-auto size-8 text-potentially-eligible" />
        <h2 className="mt-3 font-display text-2xl">Reviewer access only</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          Your account{access.email ? ` (${access.email})` : ""} is not on the
          reviewer allowlist. Set <code>REVIEWER_EMAILS</code> to grant access.
        </p>
      </div>
    );
  }

  if (items === undefined) {
    return (
      <div className="space-y-4">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-44 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-surface/60 p-12 text-center">
        <Inbox className="mx-auto size-8 text-muted-foreground" />
        <h2 className="mt-3 font-display text-2xl">Queue is clear</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          Opportunities that need human verification after ingestion will appear
          here with their extracted fields and source link.
        </p>
      </div>
    );
  }

  async function handleApprove(id: Id<"opportunities">) {
    setPendingId(id);
    try {
      await approve({ opportunityId: id });
      toast.success("Opportunity approved and published.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not approve.",
      );
    } finally {
      setPendingId(null);
    }
  }

  async function handleReject(id: Id<"opportunities">) {
    setPendingId(id);
    try {
      await reject({ opportunityId: id });
      toast.success("Opportunity archived.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not reject.");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
        {items.length} item{items.length === 1 ? "" : "s"} awaiting review
      </p>
      {items.map((item) => (
        <article
          key={item._id}
          className="space-y-4 rounded-lg border border-border bg-surface p-5 md:p-6"
        >
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-potentially-eligible/40 bg-potentially-eligible/10 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-potentially-eligible">
                  {item.category}
                </span>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {item.organization}
                </span>
              </div>
              <h2 className="font-display text-2xl leading-tight">
                {item.title}
              </h2>
              <p className="font-mono text-[11px] text-muted-foreground">
                {formatDeadline(item.deadlineAt)} · {item.locationScope}
                {item.countries.length > 0
                  ? ` · ${item.countries.slice(0, 4).join(", ")}`
                  : ""}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                size="sm"
                onClick={() => void handleApprove(item._id)}
                disabled={pendingId === item._id}
              >
                {pendingId === item._id ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="size-4" />
                )}
                Approve
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void handleReject(item._id)}
                disabled={pendingId === item._id}
              >
                <XCircle className="size-4" />
                Archive
              </Button>
            </div>
          </div>

          <p className="text-sm leading-6 text-muted-foreground">
            {item.summary}
          </p>

          <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted-foreground">
            <span>
              <strong className="font-medium text-foreground">Funding:</strong>{" "}
              {item.fundingType.replaceAll("_", " ")}
            </span>
            <span>
              <strong className="font-medium text-foreground">
                Education:
              </strong>{" "}
              {item.educationLevels.join(", ") || "—"}
            </span>
            <span>
              <strong className="font-medium text-foreground">
                Documents:
              </strong>{" "}
              {item.requiredDocuments.length} listed
            </span>
          </div>

          <a
            href={item.applicationUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-mono text-[11px] text-secondary underline-offset-4 hover:underline"
          >
            <ExternalLink className="size-3.5" />
            {hostOf(item.applicationUrl)}
          </a>
        </article>
      ))}
    </div>
  );
}
