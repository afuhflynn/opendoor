"use client";

import { useQuery } from "convex/react";
import {
  CheckCircle2,
  ExternalLink,
  Link2,
  Loader2,
  RotateCw,
  ShieldQuestion,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { cn } from "@/lib/utils";

type JobStatus =
  | "queued"
  | "scraping"
  | "extracting"
  | "validating"
  | "needs_review"
  | "published"
  | "failed";

const ACTIVE_STEPS: Array<{ status: JobStatus; label: string }> = [
  { status: "queued", label: "Queued for research" },
  { status: "scraping", label: "Reading the official page" },
  { status: "extracting", label: "Extracting facts with AI" },
  { status: "validating", label: "Validating evidence & dates" },
];

const STEP_ORDER: JobStatus[] = [
  "queued",
  "scraping",
  "extracting",
  "validating",
  "published",
];

function stepState(current: JobStatus | undefined, step: JobStatus) {
  if (!current) return "pending";
  if (current === "failed" || current === "needs_review") {
    return step === "validating" ? "active" : "pending";
  }
  const currentIndex = STEP_ORDER.indexOf(current);
  const stepIndex = STEP_ORDER.indexOf(step);
  if (current === "published") return "done";
  if (stepIndex < currentIndex) return "done";
  if (stepIndex === currentIndex) return "active";
  return "pending";
}

export function SubmitUrlDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [url, setUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const job = useQuery(
    api.ingestion.getMine,
    jobId ? { jobId: jobId as Id<"ingestionJobs"> } : "skip",
  );

  const status = (job?.status as JobStatus | undefined) ?? undefined;
  const isWorking =
    status === "queued" ||
    status === "scraping" ||
    status === "extracting" ||
    status === "validating" ||
    submitting;

  function reset() {
    setUrl("");
    setJobId(null);
    setSubmitError(null);
    setSubmitting(false);
  }

  async function submit(value?: string) {
    const candidate = (value ?? url).trim();
    if (!candidate) {
      setSubmitError("Paste an opportunity URL first.");
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const response = await fetch("/api/opportunities/submit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: candidate }),
      });
      const payload = (await response.json().catch(() => null)) as {
        jobId?: string;
        message?: string;
        warning?: string;
      } | null;

      if (!response.ok) {
        setSubmitError(
          payload?.message ?? "Submission failed. Check the URL and try again.",
        );
        setSubmitting(false);
        return;
      }
      if (payload?.jobId) {
        setJobId(payload.jobId);
        if (payload.warning) toast.warning(payload.warning);
        else toast.success("URL received — research started.");
      }
      setSubmitting(false);
    } catch {
      setSubmitError("Network error. Please try again.");
      setSubmitting(false);
    }
  }

  function handleOpenChange(next: boolean) {
    if (!next && isWorking) return; // keep the live job visible while running
    if (!next) reset();
    onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">
            Submit an opportunity URL
          </DialogTitle>
          <DialogDescription>
            Paste the official page for a scholarship, fellowship, grant,
            internship, hackathon, or competition. OpenDoor reads it, extracts
            the facts, and attaches evidence quotes.
          </DialogDescription>
        </DialogHeader>

        {!jobId && (
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            <div className="flex items-center gap-2 rounded-md border border-border bg-surface px-3 focus-within:ring-2 focus-within:ring-ring/40">
              <Link2 className="size-4 shrink-0 text-muted-foreground" />
              <Input
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://example.org/fellowship-2027"
                inputMode="url"
                autoComplete="url"
                className="border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
                aria-label="Opportunity URL"
              />
            </div>
            {submitError && (
              <p className="text-sm text-not-eligible" role="alert">
                {submitError}
              </p>
            )}
            <DialogFooter>
              <Button type="submit" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Submitting…
                  </>
                ) : (
                  "Start research"
                )}
              </Button>
            </DialogFooter>
          </form>
        )}

        {jobId && (
          <div className="space-y-4">
            <ol className="space-y-2.5">
              {ACTIVE_STEPS.map((step) => {
                const state = stepState(status, step.status);
                return (
                  <li key={step.status} className="flex items-center gap-3">
                    {state === "done" ? (
                      <CheckCircle2 className="size-5 shrink-0 text-eligible" />
                    ) : state === "active" ? (
                      <Loader2 className="size-5 shrink-0 animate-spin text-primary" />
                    ) : (
                      <span className="size-5 shrink-0 rounded-full border border-border" />
                    )}
                    <span
                      className={cn(
                        "text-sm",
                        state === "pending" && "text-muted-foreground",
                        state === "active" && "font-medium text-foreground",
                        state === "done" && "text-foreground",
                      )}
                    >
                      {step.label}
                    </span>
                  </li>
                );
              })}
            </ol>

            {status === "published" && (
              <div className="space-y-3 rounded-md border border-eligible/30 bg-eligible/5 p-4">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-eligible" />
                  <div className="space-y-1">
                    <p className="text-sm font-medium">
                      Published to the opportunity index
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Evidence, dates, and eligibility fields were extracted.
                      Eligibility assessments run automatically for your
                      profile.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href="/opportunities"
                    className={buttonVariants({
                      size: "sm",
                      variant: "outline",
                    })}
                  >
                    <ExternalLink className="size-4" /> View index
                  </a>
                  <Button size="sm" variant="ghost" onClick={reset}>
                    Submit another
                  </Button>
                </div>
              </div>
            )}

            {status === "needs_review" && (
              <div className="space-y-3 rounded-md border border-potentially-eligible/40 bg-potentially-eligible/5 p-4">
                <div className="flex items-start gap-2">
                  <ShieldQuestion className="mt-0.5 size-5 shrink-0 text-potentially-eligible" />
                  <div className="space-y-1">
                    <p className="text-sm font-medium">
                      Sent to the review queue
                    </p>
                    <p className="text-sm text-muted-foreground">
                      The page was read, but some facts need verification before
                      publishing. A reviewer will check it shortly.
                    </p>
                    {job?.error && (
                      <p className="max-h-28 overflow-auto rounded bg-background/60 p-2 font-mono text-[11px] leading-5 text-muted-foreground">
                        {job.error}
                      </p>
                    )}
                  </div>
                </div>
                <Button size="sm" variant="ghost" onClick={reset}>
                  Submit another URL
                </Button>
              </div>
            )}

            {status === "failed" && (
              <div className="space-y-3 rounded-md border border-not-eligible/40 bg-not-eligible/5 p-4">
                <div className="flex items-start gap-2">
                  <XCircle className="mt-0.5 size-5 shrink-0 text-not-eligible" />
                  <div className="space-y-1">
                    <p className="text-sm font-medium">Research failed</p>
                    <p className="text-sm text-muted-foreground">
                      {job?.error ??
                        "The page could not be processed. Check the URL and try again."}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void submit(url)}
                  >
                    <RotateCw className="size-4" /> Retry
                  </Button>
                  <Button size="sm" variant="ghost" onClick={reset}>
                    Start over
                  </Button>
                </div>
              </div>
            )}

            {isWorking && status !== "failed" && status !== "needs_review" && (
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                This updates live — you can leave the dialog open.
              </p>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function SubmitUrlButton({
  label = "Add opportunity",
  size = "default",
  variant = "default",
  className,
}: {
  label?: string;
  size?: "default" | "sm" | "lg" | "icon";
  variant?: "default" | "outline" | "secondary" | "ghost";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        size={size}
        variant={variant}
        className={className}
        onClick={() => setOpen(true)}
      >
        <Link2 className="size-4" />
        {label}
      </Button>
      <SubmitUrlDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
