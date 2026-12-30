import Link from "next/link";
import { BrandWordmark } from "@/components/app-shell/brand";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Slim marketing-style header for anonymous visitors browsing the public
 * catalogue. Authenticated users get the full app sidebar instead.
 */
export function PublicHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between gap-4 px-4 md:px-8">
        <BrandWordmark href="/" />

        <nav
          aria-label="Public navigation"
          className="hidden items-center gap-7 text-sm font-medium text-muted-foreground md:flex"
        >
          <Link
            href="/opportunities"
            className="transition-colors hover:text-foreground"
          >
            Opportunities
          </Link>
          <Link
            href="/#how-it-works"
            className="transition-colors hover:text-foreground"
          >
            How it works
          </Link>
          <Link
            href="/#eligibility"
            className="transition-colors hover:text-foreground"
          >
            Eligibility
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/sign-in"
            className="hidden rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground sm:inline-flex"
          >
            Sign in
          </Link>
          <Link
            href="/sign-up"
            className={cn(
              buttonVariants({ size: "sm" }),
              "h-9 rounded-xl px-4 text-sm font-semibold",
            )}
          >
            Get started
          </Link>
        </div>
      </div>
    </header>
  );
}
