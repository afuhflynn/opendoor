import { formatDateShort } from "@/lib/format";

export type DeadlineTone =
  | "closed"
  | "overdue"
  | "today"
  | "urgent"
  | "soon"
  | "normal"
  | "rolling"
  | "open"
  | "unknown";

export interface DeadlineInfo {
  tone: DeadlineTone;
  /** Full sentence-ish label for tooltips / detail rows. */
  label: string;
  /** Short chip text. */
  chip: string;
  days?: number;
  dateLabel?: string;
}

type DeadlineSource = {
  deadlineAt?: number | null;
  deadlineType?: string | null;
  status?: string | null;
};

const DAY = 86_400_000;

/**
 * Single source of truth for deadline urgency across cards, chips,
 * the detail rail, dashboard and applications. Pure + unit-testable.
 */
export function getDeadlineInfo(
  opp: DeadlineSource,
  now: number = Date.now(),
): DeadlineInfo {
  const dateLabel = opp.deadlineAt
    ? formatDateShort(opp.deadlineAt)
    : undefined;

  if (opp.status === "closed") {
    return {
      tone: "closed",
      label: dateLabel ? `Closed · ${dateLabel}` : "Closed",
      chip: "Closed",
      dateLabel,
    };
  }

  if (opp.deadlineType === "rolling") {
    return {
      tone: "rolling",
      label: "Rolling admissions — review happens on a schedule",
      chip: "Rolling",
    };
  }

  if (opp.deadlineType === "open") {
    return {
      tone: "open",
      label: "Open deadline — applications accepted until filled",
      chip: "Open",
    };
  }

  if (!opp.deadlineAt) {
    return {
      tone: "unknown",
      label: "Deadline not stated — verify on the official page",
      chip: "Date TBA",
    };
  }

  const days = Math.ceil((opp.deadlineAt - now) / DAY);

  if (opp.deadlineAt < now) {
    return {
      tone: "overdue",
      label: `Deadline passed · ${dateLabel}`,
      chip: "Passed",
      days,
      dateLabel,
    };
  }
  if (days <= 0) {
    return {
      tone: "today",
      label: `Closes today · ${dateLabel}`,
      chip: "Closes today",
      days: 0,
      dateLabel,
    };
  }
  if (days <= 3) {
    return {
      tone: "urgent",
      label: `Closes in ${days} day${days === 1 ? "" : "s"} · ${dateLabel}`,
      chip: `${days}d left`,
      days,
      dateLabel,
    };
  }
  if (days <= 7) {
    return {
      tone: "soon",
      label: `Closes in ${days} days · ${dateLabel}`,
      chip: `${days}d left`,
      days,
      dateLabel,
    };
  }
  return {
    tone: "normal",
    label: `Closes ${dateLabel} · ${days} days away`,
    chip: dateLabel ?? `${days}d`,
    days,
    dateLabel,
  };
}

/** Tailwind classes for the deadline chip by tone (full literals for JIT). */
export const DEADLINE_CHIP_CLASSES: Record<DeadlineTone, string> = {
  closed: "border-border bg-muted text-muted-foreground",
  overdue: "border-not-eligible/30 bg-not-eligible/10 text-not-eligible",
  today: "border-not-eligible/30 bg-not-eligible/10 text-not-eligible",
  urgent: "border-not-eligible/25 bg-not-eligible/10 text-not-eligible",
  soon: "border-potentially-eligible/30 bg-potentially-eligible/10 text-potentially-eligible",
  normal: "border-border bg-card text-foreground/80",
  rolling:
    "border-secondary/25 bg-secondary/10 text-secondary dark:text-[#a9c2e0]",
  open: "border-eligible/30 bg-eligible/10 text-eligible",
  unknown: "border-dashed border-border bg-transparent text-muted-foreground",
};
