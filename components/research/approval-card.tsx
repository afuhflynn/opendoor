"use client";

import {
  ArrowRight,
  BookmarkCheck,
  Briefcase,
  Check,
  ListChecks,
  Loader2,
  ShieldQuestion,
  X,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { toolNameForPart } from "@/lib/ai/citations";
import { cn } from "@/lib/utils";

/** Structural subset of a `tool-*` / `dynamic-tool` UI part used here. */
export type ApprovalToolPart = {
  type: string;
  toolCallId?: string;
  toolName?: string;
  state?: string;
  input?: unknown;
  output?: unknown;
  errorText?: string;
  approval?: {
    id?: string;
    approved?: boolean;
    reason?: string;
  };
};

type ActionMeta = {
  title: string;
  confirm: string;
  icon: typeof BookmarkCheck;
  href?: string;
  hrefLabel?: string;
};

function inputRecord(part: ApprovalToolPart): Record<string, unknown> {
  return typeof part.input === "object" && part.input !== null
    ? (part.input as Record<string, unknown>)
    : {};
}

function outputRecord(part: ApprovalToolPart): Record<string, unknown> | null {
  return typeof part.output === "object" && part.output !== null
    ? (part.output as Record<string, unknown>)
    : null;
}

function asString(value: unknown, max = 160): string {
  return typeof value === "string" && value.trim()
    ? value.trim().slice(0, max)
    : "";
}

function actionMeta(part: ApprovalToolPart): ActionMeta {
  const input = inputRecord(part);
  const slug = asString(input.slug, 120);
  const title = asString(input.title, 160);
  const toolName = toolNameForPart(part);

  switch (toolName) {
    case "saveOpportunity":
      return {
        title: "Save this opportunity?",
        confirm: `Add “${slug}” to your saved list${input.watch === true ? " and watch its deadlines" : ""}.`,
        icon: BookmarkCheck,
        href: "/saved",
        hrefLabel: "Open saved list",
      };
    case "createApplication":
      return {
        title: "Start an application tracker?",
        confirm: `Create an application for “${slug}” and track its tasks and stage.`,
        icon: Briefcase,
        href: "/applications",
        hrefLabel: "Open applications",
      };
    case "addApplicationTask":
      return {
        title: "Add an application task?",
        confirm: `Add task “${title || "Untitled task"}” to the application for “${slug}”.`,
        icon: ListChecks,
        href: "/applications",
        hrefLabel: "Open applications",
      };
    case "deepResearch":
      return {
        title: "Run deep research?",
        confirm:
          "Queue a Firecrawl Agent deep-research run for this request. It may use external web credits and results are unverified until ingested.",
        icon: ShieldQuestion,
      };
    default:
      return {
        title: "Approve this action?",
        confirm: `Allow the Copilot to run ${toolName === "tool" ? "this action" : toolName}.`,
        icon: ShieldQuestion,
      };
  }
}

function outputErrorMessage(part: ApprovalToolPart): string | null {
  const output = outputRecord(part);
  const error = output?.error;
  if (typeof error === "object" && error !== null) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message) return message;
  }
  return part.errorText || null;
}

/**
 * Human-in-the-loop approval card for the three side-effecting tools.
 * Renders the request, the responded/pending state, and the final result.
 */
export function ApprovalCard({
  part,
  onRespond,
  disabled = false,
}: {
  part: ApprovalToolPart;
  onRespond: (approvalId: string, approved: boolean) => void;
  disabled?: boolean;
}) {
  const meta = actionMeta(part);
  const approvalId = part.approval?.id ?? "";
  const state = part.state ?? "input-available";
  const pending = state === "approval-requested";
  const responded = state === "approval-responded";
  const succeeded = state === "output-available";
  const denied = state === "output-denied";
  const failed = state === "output-error";
  const output = outputRecord(part);
  const resultHref = typeof output?.href === "string" ? output.href : meta.href;
  const errorMessage = failed ? outputErrorMessage(part) : null;

  return (
    <div
      className={cn(
        "rounded-2xl border p-3.5 shadow-soft transition-colors",
        pending && "border-primary/40 bg-primary/[0.06]",
        responded && "border-border bg-muted/40",
        succeeded && "border-eligible/40 bg-eligible/[0.07]",
        denied && "border-not-eligible/40 bg-not-eligible/[0.07]",
        failed && "border-destructive/40 bg-destructive/[0.06]",
        !pending &&
          !responded &&
          !succeeded &&
          !denied &&
          !failed &&
          "border-border bg-card",
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl",
            pending && "bg-primary/15 text-primary",
            responded && "bg-muted text-muted-foreground",
            succeeded && "bg-eligible/15 text-eligible",
            denied && "bg-not-eligible/15 text-not-eligible",
            failed && "bg-destructive/12 text-destructive",
          )}
        >
          {pending ? (
            <ShieldQuestion className="size-4.5" aria-hidden />
          ) : responded ? (
            <Loader2 className="size-4.5 animate-spin" aria-hidden />
          ) : succeeded ? (
            <Check className="size-4.5" aria-hidden />
          ) : (
            <X className="size-4.5" aria-hidden />
          )}
        </span>

        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm font-bold text-foreground">{meta.title}</p>
          <p className="text-[13px] leading-5 text-muted-foreground">
            {meta.confirm}
          </p>

          {part.approval?.reason && pending ? (
            <p className="text-xs text-muted-foreground">
              {part.approval.reason}
            </p>
          ) : null}

          {responded ? (
            <p className="flex items-center gap-1.5 pt-1 text-xs font-semibold text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" />
              {part.approval?.approved === false
                ? "Denied — telling the Copilot…"
                : "Approved — running the action…"}
            </p>
          ) : null}

          {denied ? (
            <p className="flex items-center gap-1.5 pt-1 text-xs font-semibold text-not-eligible">
              <XCircle className="size-3.5" />
              Action denied. The Copilot will not retry without you asking.
            </p>
          ) : null}

          {failed && errorMessage ? (
            <p className="pt-1 text-xs leading-5 font-medium text-destructive">
              {errorMessage}
            </p>
          ) : null}

          {succeeded ? (
            <div className="flex flex-wrap items-center gap-2 pt-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-eligible/12 px-2 py-0.5 text-xs font-semibold text-eligible">
                <Check className="size-3" /> Done
              </span>
              {resultHref ? (
                <Link
                  href={resultHref}
                  className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-primary hover:bg-primary/10"
                >
                  {meta.hrefLabel ?? "View"}
                  <ArrowRight className="size-3.5" />
                </Link>
              ) : null}
            </div>
          ) : null}

          {pending && approvalId ? (
            <div className="flex flex-wrap items-center gap-2 pt-2.5">
              <Button
                type="button"
                size="sm"
                className="h-8 rounded-lg px-3.5"
                disabled={disabled}
                onClick={() => onRespond(approvalId, true)}
              >
                <Check className="size-3.5" />
                Approve
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 rounded-lg px-3.5"
                disabled={disabled}
                onClick={() => onRespond(approvalId, false)}
              >
                <X className="size-3.5" />
                Deny
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
