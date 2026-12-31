import { Clock } from "lucide-react";
import {
  DEADLINE_CHIP_CLASSES,
  getDeadlineInfo,
} from "@/lib/opportunities/deadline";
import { cn } from "@/lib/utils";

export function DeadlineChip({
  opportunity,
  className,
  showIcon = true,
}: {
  opportunity: {
    deadlineAt?: number | null;
    deadlineType?: string | null;
    status?: string | null;
  };
  className?: string;
  showIcon?: boolean;
}) {
  const info = getDeadlineInfo(opportunity);

  return (
    <span
      title={info.label}
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 font-mono text-[10.5px] font-bold tracking-wide uppercase",
        DEADLINE_CHIP_CLASSES[info.tone],
        className,
      )}
    >
      {showIcon ? <Clock className="size-3" aria-hidden /> : null}
      {info.chip}
    </span>
  );
}
