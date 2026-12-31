import { cn } from "@/lib/utils";

export type EligibilityStatusValue =
  | "eligible"
  | "potentially_eligible"
  | "not_eligible";

const STAMP_STYLES: Record<EligibilityStatusValue, string> = {
  eligible: "border-eligible/30 bg-eligible/10 text-eligible",
  potentially_eligible:
    "border-potentially-eligible/30 bg-potentially-eligible/10 text-potentially-eligible",
  not_eligible: "border-not-eligible/30 bg-not-eligible/10 text-not-eligible",
};

const STAMP_LABELS: Record<EligibilityStatusValue, string> = {
  eligible: "Eligible",
  potentially_eligible: "Potentially eligible",
  not_eligible: "Not eligible",
};

const STAMP_HINTS: Record<EligibilityStatusValue, string> = {
  eligible: "You meet the stated hard criteria.",
  potentially_eligible:
    "Some criteria need verification on the official source.",
  not_eligible: "A stated requirement is not met by your profile.",
};

function DoorGlyph({
  status,
  className,
}: {
  status: EligibilityStatusValue;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.1}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <title>{STAMP_LABELS[status]}</title>
      <path d="M4 21h16" />
      <path d="M6.5 21V10.5a5.5 5.5 0 0 1 11 0V21" />
      {status === "eligible" ? (
        <path d="M10 21v-7.6a2 2 0 0 1 4 0V21" />
      ) : status === "not_eligible" ? (
        <path d="M12 10.5V21" />
      ) : (
        <path d="M12 12.5V21" strokeDasharray="2.4 2.6" />
      )}
    </svg>
  );
}

const SIZE_STYLES = {
  sm: {
    pill: "gap-1 rounded-full px-2 py-0.5 text-[10.5px]",
    glyph: "size-3",
  },
  md: {
    pill: "gap-1.5 rounded-full px-2.5 py-1 text-xs",
    glyph: "size-3.5",
  },
  lg: {
    pill: "gap-2 rounded-2xl px-4 py-2 text-sm",
    glyph: "size-5",
  },
} as const;

export function EligibilityStamp({
  status,
  size = "md",
  showLabel = true,
  className,
}: {
  status?: string | null;
  size?: keyof typeof SIZE_STYLES;
  showLabel?: boolean;
  className?: string;
}) {
  if (
    status !== "eligible" &&
    status !== "potentially_eligible" &&
    status !== "not_eligible"
  ) {
    return null;
  }

  const sizeStyles = SIZE_STYLES[size];

  return (
    <span
      title={STAMP_HINTS[status]}
      className={cn(
        "inline-flex shrink-0 items-center font-bold whitespace-nowrap",
        sizeStyles.pill,
        STAMP_STYLES[status],
        className,
      )}
    >
      <DoorGlyph status={status} className={sizeStyles.glyph} />
      {showLabel ? STAMP_LABELS[status] : null}
    </span>
  );
}
