import { DoorOpen } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground shadow-soft",
        className,
      )}
      aria-hidden
    >
      <DoorOpen className="size-5" strokeWidth={2.2} />
    </span>
  );
}

export function BrandWordmark({
  className,
  href = "/dashboard",
  tagline = true,
}: {
  className?: string;
  href?: string;
  tagline?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn("group flex items-center gap-2.5", className)}
      aria-label="OpenDoor home"
    >
      <BrandMark className="transition-transform duration-200 group-hover:-rotate-3" />
      <span className="leading-none">
        <span className="block font-display text-[19px] font-bold tracking-tight text-foreground">
          OpenDoor
        </span>
        {tagline && (
          <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.24em] text-muted-foreground">
            Opportunity intelligence
          </span>
        )}
      </span>
    </Link>
  );
}
