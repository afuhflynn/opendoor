import { BadgeCheck, Globe, ShieldQuestion } from "lucide-react";
import { formatDateShort } from "@/lib/format";
import { cn } from "@/lib/utils";

interface SourceLike {
  url?: string;
  publisherDomain?: string;
  verificationStatus?: string;
  lastCheckedAt?: number;
}

function hostOf(url?: string): string {
  if (!url) return "official source";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "official source";
  }
}

export function SourceBadge({
  source,
  isDemo = false,
  className,
}: {
  source?: SourceLike | null;
  isDemo?: boolean;
  className?: string;
}) {
  if (source) {
    const verified = source.verificationStatus === "verified";
    const domain = source.publisherDomain || hostOf(source.url);
    return (
      <span
        className={cn(
          "inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground",
          className,
        )}
      >
        {verified ? (
          <BadgeCheck className="size-4 shrink-0 text-eligible" />
        ) : (
          <ShieldQuestion className="size-4 shrink-0 text-potentially-eligible" />
        )}
        <span className="font-semibold text-foreground/75">{domain}</span>
        <span aria-hidden>·</span>
        <span className="font-mono text-[10.5px]">
          {verified && source.lastCheckedAt
            ? `Verified ${formatDateShort(source.lastCheckedAt)}`
            : source.verificationStatus === "needs_review"
              ? "Needs review"
              : "Unverified"}
        </span>
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground",
        className,
      )}
    >
      <Globe className="size-3.5 shrink-0" />
      {isDemo ? (
        <>
          <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[9.5px] font-bold tracking-wider uppercase">
            Demo
          </span>
          Seed listing — verify details on the official site
        </>
      ) : (
        "Source pending verification"
      )}
    </span>
  );
}
