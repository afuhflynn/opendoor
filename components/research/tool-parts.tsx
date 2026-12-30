"use client";

import { useQuery } from "convex/react";
import { ExternalLink } from "lucide-react";
import { Confirmation } from "@/components/ai-elements/confirmation";
import { Trace, TraceStep } from "@/components/ai-elements/trace";
import { api } from "@/convex/_generated/api";
import {
  isSideEffectTool,
  record,
  safeHttpUrl,
  toolNameOf,
} from "@/lib/contracts/copilot";

export type AnyPart = Record<string, unknown> & { type: string };

const LABELS: Record<string, string> = {
  searchOpportunities: "Searched opportunities",
  getOpportunity: "Read opportunity details",
  checkMyEligibility: "Checked eligibility",
  listUpcomingDeadlines: "Listed upcoming deadlines",
  webResearch: "Queued web research",
};

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function WebSearchStatus({ searchId }: { searchId: string }) {
  const search = useQuery(api.copilot.getWebSearch, { searchId });
  if (!search) return null;
  return (
    <div className="mt-1 space-y-1" aria-live="polite">
      <p>
        Web research: <span className="font-mono">{search.status}</span>
        {search.error ? ` — ${search.error}` : ""}
      </p>
      {search.jobs.length > 0 && (
        <ul className="space-y-1">
          {search.jobs.map((job) => {
            const url = safeHttpUrl(job.sourceUrl);
            return (
              <li key={job.jobId}>
                {url ? (
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-secondary underline underline-offset-2"
                  >
                    {job.title ?? new URL(url).hostname}
                    <ExternalLink className="size-3" />
                  </a>
                ) : (
                  "Source"
                )}{" "}
                · {job.status.replaceAll("_", " ")}
              </li>
            );
          })}
        </ul>
      )}
      {search.jobs.some((job) => job.status === "published") && (
        <p>Ask the copilot to search again to include published results.</p>
      )}
    </div>
  );
}

export function ResearchTrace({ parts }: { parts: AnyPart[] }) {
  const running = parts.some(
    (p) => p.state === "input-streaming" || p.state === "input-available",
  );
  return (
    <Trace count={parts.length} running={running}>
      {parts.map((part, index) => {
        const name = toolNameOf(part) ?? "tool";
        const input = record(part.input);
        const output = record(part.output);
        const state = str(part.state);
        const status =
          state === "output-error"
            ? "error"
            : state === "output-available"
              ? "done"
              : state === "input-streaming" || state === "input-available"
                ? "running"
                : "pending";
        const opportunities = Array.isArray(output.opportunities)
          ? output.opportunities.map(record)
          : [];
        const assessment = record(output.assessment);
        return (
          <TraceStep
            key={str(part.toolCallId) || String(index)}
            status={status}
            label={
              status === "running"
                ? name === "checkMyEligibility"
                  ? "Checking eligibility…"
                  : "Looking up research…"
                : (LABELS[name] ?? name)
            }
          >
            {(str(input.query) || typeof input.days === "number") && (
              <p>
                {str(input.query)
                  ? `Query: ${str(input.query)}`
                  : `Next ${String(input.days)} days`}
              </p>
            )}
            {opportunities.length > 0 && (
              <ul>
                {opportunities.map((o) => (
                  <li key={str(o.id)}>{str(o.title)}</li>
                ))}
              </ul>
            )}
            {typeof assessment.status === "string" && (
              <p>Result: {assessment.status.replaceAll("_", " ")}</p>
            )}
            {assessment.profileMissing === true && (
              <p>Complete your profile to check eligibility.</p>
            )}
            {str(output.message) && <p>{str(output.message)}</p>}
            {str(output.searchId) && (
              <WebSearchStatus searchId={str(output.searchId)} />
            )}
            {status === "error" && <p>This step could not be completed.</p>}
          </TraceStep>
        );
      })}
    </Trace>
  );
}

export function ResearchApproval({
  part,
  onDecide,
  disabled,
  waitingForDecisions = false,
}: {
  part: AnyPart;
  onDecide?: (id: string, approved: boolean) => void;
  disabled?: boolean;
  waitingForDecisions?: boolean;
}) {
  const name = toolNameOf(part) ?? "";
  const input = record(part.input);
  const output = record(part.output);
  const approval = record(part.approval);
  const target = useQuery(
    api.copilot.describeTarget,
    isSideEffectTool(name) &&
      (str(input.opportunityId) || str(input.applicationId))
      ? {
          ...(str(input.applicationId)
            ? { applicationId: str(input.applicationId) }
            : { opportunityId: str(input.opportunityId) }),
        }
      : "skip",
  );

  const title =
    name === "saveOpportunity"
      ? "Save this opportunity?"
      : name === "createApplication"
        ? "Start tracking an application?"
        : "Add a task to your application?";

  const raw = str(part.state);
  let state: "requested" | "approved" | "denied" | "done" | "error" =
    "requested";
  if (raw === "output-available") state = "done";
  else if (raw === "output-denied") state = "denied";
  else if (raw === "output-error") state = "error";
  else if (raw === "approval-responded") {
    state = approval.approved === true ? "approved" : "denied";
  }

  const completedTitle =
    name === "saveOpportunity"
      ? "Opportunity saved"
      : name === "createApplication"
        ? "Application started"
        : "Task added";

  return (
    <Confirmation
      title={state === "done" ? completedTitle : title}
      state={
        state === "approved" && waitingForDecisions
          ? "awaiting-decisions"
          : state
      }
      disabled={disabled}
      onApprove={
        onDecide && str(approval.id)
          ? () => onDecide(str(approval.id), true)
          : undefined
      }
      onDeny={
        onDecide && str(approval.id)
          ? () => onDecide(str(approval.id), false)
          : undefined
      }
    >
      <p>
        {target?.title ??
          (str(output.title) ||
            (target === null
              ? "This item is no longer available."
              : "Loading…"))}
      </p>
      {name === "addApplicationTask" && (
        <p>
          Task: {str(input.title)}
          {str(input.dueDate) ? ` · due ${str(input.dueDate)}` : ""}
        </p>
      )}
      {str(input.description) && <p>{str(input.description)}</p>}
      {name === "createApplication" && state === "requested" && (
        <p>This creates a tracker entry. It does not submit an application.</p>
      )}
      {name === "saveOpportunity" && target?.saved && (
        <p className="text-eligible">
          {state === "done"
            ? "Saved to your list."
            : "This opportunity is already in your saved list."}
        </p>
      )}
      {name === "createApplication" && state === "done" && target?.stage && (
        <p className="text-eligible">Application stage: {target.stage}.</p>
      )}
    </Confirmation>
  );
}
