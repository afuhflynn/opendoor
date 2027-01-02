"use client";

import {
  AlertTriangle,
  Bookmark,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  FileSearch,
  Globe,
  ListChecks,
  Loader2,
  Radar,
  Search,
  Wrench,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { toolNameForPart } from "@/lib/ai/citations";
import { getToolLabel } from "@/lib/ai/tool-labels";
import { cn } from "@/lib/utils";
import { ApprovalCard, type ApprovalToolPart } from "./approval-card";

/** Structural tool-part shape used by the trace UI. */
export type ToolTracePart = ApprovalToolPart;

const TOOL_ICONS: Record<string, typeof Search> = {
  searchOpportunities: Search,
  getOpportunity: FileSearch,
  checkMyEligibility: ClipboardCheck,
  listUpcomingDeadlines: CalendarClock,
  webResearch: Globe,
  deepResearch: Radar,
  saveOpportunity: Bookmark,
  createApplication: Briefcase,
  addApplicationTask: ListChecks,
};

const GATED_TOOLS = new Set([
  "saveOpportunity",
  "createApplication",
  "addApplicationTask",
  "deepResearch",
]);

export function isToolTracePart(part: {
  type?: unknown;
}): part is ToolTracePart {
  return (
    typeof part.type === "string" &&
    (part.type.startsWith("tool-") || part.type === "dynamic-tool")
  );
}

/** Resolve the tool name for both static (`tool-<name>`) and dynamic parts. */
function resolveToolName(part: ToolTracePart): string {
  return toolNameForPart(part);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

function asText(value: unknown, max = 120): string {
  if (typeof value !== "string") return "";
  const clean = value.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

/** One-line plain-language summary of a tool call's input/output. */
export function summarizeToolPart(part: ToolTracePart): string {
  const input = asRecord(part.input);
  const output = asRecord(part.output);

  if (part.state === "output-error" || output?.error) {
    const error = asRecord(output?.error);
    return asText(error?.message ?? part.errorText, 140) || "Tool failed";
  }

  if (part.state === "approval-requested") {
    return "Waiting for your approval";
  }
  if (part.state === "approval-responded") {
    return part.approval?.approved === false
      ? "Approval denied"
      : "Approved · running";
  }

  if (output) {
    if (typeof output.count === "number") {
      return `${output.count} result${output.count === 1 ? "" : "s"}`;
    }
    if (output.saved === true) return "Opportunity saved";
    if (typeof output.taskId === "string") return "Task added";
    if (typeof output.applicationId === "string") {
      return "Application started";
    }
    if (typeof output.status === "string") {
      return `Eligibility: ${output.status.replace(/_/g, " ")}`;
    }
    if (typeof output.note === "string") return asText(output.note, 140);
    if (Array.isArray(output.results)) {
      return `${output.results.length} result${output.results.length === 1 ? "" : "s"}`;
    }
    if (typeof output.title === "string") return asText(output.title, 120);
  }

  if (input) {
    if (typeof input.query === "string") return `“${asText(input.query, 80)}”`;
    if (typeof input.slug === "string") return asText(input.slug, 100);
    if (typeof input.days === "number") return `Next ${input.days} days`;
    if (typeof input.title === "string") return asText(input.title, 100);
  }

  if (part.state === "input-streaming") return "Preparing arguments…";
  return "Working…";
}

function StatusIcon({ part }: { part: ToolTracePart }) {
  const state = part.state ?? "input-available";
  if (state === "output-available") {
    return <CheckCircle2 className="size-4 text-eligible" aria-hidden />;
  }
  if (state === "output-error") {
    return <XCircle className="size-4 text-destructive" aria-hidden />;
  }
  if (state === "output-denied") {
    return <XCircle className="size-4 text-not-eligible" aria-hidden />;
  }
  if (state === "approval-requested") {
    return <AlertTriangle className="size-4 text-primary" aria-hidden />;
  }
  return <Loader2 className="size-4 animate-spin text-primary" aria-hidden />;
}

function DetailBlock({ label, value }: { label: string; value: unknown }) {
  if (value === undefined) return null;
  let json: string;
  try {
    json = JSON.stringify(value, null, 2);
  } catch {
    json = String(value);
  }
  if (!json || json === "{}" || json === "null") return null;
  const truncated = json.length > 4000 ? `${json.slice(0, 4000)}\n…` : json;
  return (
    <div>
      <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
        {label}
      </p>
      <pre className="max-h-56 overflow-auto rounded-lg border border-border bg-background/70 p-2 font-mono text-[11px] leading-4.5 text-foreground/85">
        {truncated}
      </pre>
    </div>
  );
}

function ToolCallRow({
  part,
  onRespond,
}: {
  part: ToolTracePart;
  onRespond: (approvalId: string, approved: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const name = resolveToolName(part);
  const Icon = TOOL_ICONS[name] ?? Wrench;
  const summary = summarizeToolPart(part);
  const hasDetails =
    part.input !== undefined ||
    part.output !== undefined ||
    Boolean(part.errorText);
  const isError = part.state === "output-error";
  const isWeb = name === "webResearch";

  if (GATED_TOOLS.has(name)) {
    if (
      part.state === "approval-requested" ||
      part.state === "approval-responded" ||
      part.state === "output-available" ||
      part.state === "output-denied" ||
      part.state === "output-error"
    ) {
      return <ApprovalCard part={part} onRespond={onRespond} />;
    }
  }

  return (
    <div
      className={cn(
        "rounded-xl border bg-background/55 transition-colors",
        isError ? "border-destructive/35" : "border-border",
      )}
    >
      <button
        type="button"
        onClick={() => hasDetails && setOpen((value) => !value)}
        aria-expanded={open}
        disabled={!hasDetails}
        className={cn(
          "flex w-full items-center gap-2.5 px-2.5 py-2 text-left",
          hasDetails ? "cursor-pointer" : "cursor-default",
        )}
      >
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-muted text-foreground/75">
          <Icon className="size-3.5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-[13px] font-semibold text-foreground">
              {getToolLabel(name)}
            </span>
          </span>
          <span
            className={cn(
              "block truncate text-xs",
              isError ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {summary}
          </span>
        </span>
        <StatusIcon part={part} />
        {hasDetails ? (
          <ChevronRight
            className={cn(
              "size-3.5 shrink-0 text-muted-foreground transition-transform",
              open && "rotate-90",
            )}
          />
        ) : null}
      </button>

      {open ? (
        <div className="space-y-2 border-t border-border px-2.5 py-2">
          {isWeb ? (
            <p className="rounded-lg bg-potentially-eligible/10 px-2 py-1.5 text-[11px] leading-4 text-potentially-eligible">
              Unverified web leads outside the OpenDoor catalogue — never cite
              these as stored sources.
            </p>
          ) : null}
          <DetailBlock label="Input" value={part.input} />
          <DetailBlock
            label={part.state === "output-error" ? "Error" : "Output"}
            value={part.errorText ? part.errorText : part.output}
          />
        </div>
      ) : null}
    </div>
  );
}

/** Collapsible trace listing every tool call in one assistant turn. */
export function ToolTrace({
  parts,
  onRespond,
}: {
  parts: ToolTracePart[];
  onRespond: (approvalId: string, approved: boolean) => void;
}) {
  const [open, setOpen] = useState<boolean>(() =>
    parts.some(
      (part) =>
        part.state === "approval-requested" ||
        part.state === "input-streaming" ||
        part.state === "input-available" ||
        part.state === "approval-responded",
    ),
  );

  if (parts.length === 0) return null;

  const awaitingApproval = parts.some(
    (part) => part.state === "approval-requested",
  );
  const running = parts.some(
    (part) =>
      part.state === "input-streaming" ||
      part.state === "input-available" ||
      part.state === "approval-responded",
  );

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex items-center gap-1.5 rounded-lg px-1 py-0.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:text-foreground"
      >
        <ChevronRight
          className={cn("size-3.5 transition-transform", open && "rotate-90")}
        />
        Research steps · {parts.length}
        {awaitingApproval ? (
          <span className="ml-1 rounded-full bg-primary/12 px-1.5 py-px text-[9.5px] tracking-normal text-primary">
            approval needed
          </span>
        ) : running ? (
          <Loader2 className="ml-0.5 size-3 animate-spin text-primary" />
        ) : (
          <CheckCircle2 className="ml-0.5 size-3 text-eligible" />
        )}
      </button>

      {open ? (
        <div className="space-y-1.5">
          {parts.map((part, index) => (
            <ToolCallRow
              key={part.toolCallId ?? `${resolveToolName(part)}-${index}`}
              part={part}
              onRespond={onRespond}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
