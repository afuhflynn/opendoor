"use client";

import { useQuery } from "convex/react";
import { ChevronRight, Menu, Plus, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMark } from "@/components/app-shell/brand";
import { routeBreadcrumb } from "@/components/app-shell/nav-config";
import { NotificationBell } from "@/components/app-shell/notification-bell";
import { useShellActions } from "@/components/app-shell/shell-context";
import { ThemeToggle } from "@/components/app-shell/theme-toggle";
import { UserMenu } from "@/components/app-shell/user-menu";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";

export function Topbar({ onOpenMobileNav }: { onOpenMobileNav: () => void }) {
  const pathname = usePathname();
  const { openPalette, openSubmit } = useShellActions();
  const reviewer = useQuery(api.review.reviewerStatus);
  const crumb = routeBreadcrumb(pathname);

  return (
    <header className="sticky top-0 z-20 border-b border-border/70 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center gap-2 px-4 md:gap-3 md:px-8">
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground lg:hidden"
          aria-label="Open navigation menu"
          onClick={onOpenMobileNav}
        >
          <Menu className="size-5" />
        </Button>

        <Link
          href="/dashboard"
          className="lg:hidden"
          aria-label="OpenDoor dashboard"
        >
          <BrandMark className="size-8 rounded-lg" />
        </Link>

        <nav
          aria-label="Breadcrumb"
          className="hidden min-w-0 items-center gap-1.5 md:flex"
        >
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            OpenDoor
          </span>
          {crumb.parent ? (
            <>
              <ChevronRight className="size-3 text-muted-foreground/50" />
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground/80">
                {crumb.parent}
              </span>
            </>
          ) : null}
          <ChevronRight className="size-3 text-muted-foreground/50" />
          <span className="truncate text-xs font-semibold text-foreground/85">
            {crumb.current}
          </span>
        </nav>

        <div className="ml-auto flex items-center gap-1 md:gap-1.5">
          <button
            type="button"
            onClick={openPalette}
            className="hidden h-10 w-60 items-center gap-2 rounded-xl border border-border bg-card/70 px-3 text-sm text-muted-foreground transition-all duration-150 hover:border-primary/40 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 xl:flex"
          >
            <Search className="size-4 shrink-0" />
            <span className="flex-1 text-left">Search opportunities…</span>
            <kbd className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold">
              ⌘K
            </kbd>
          </button>

          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground xl:hidden"
            aria-label="Search"
            onClick={openPalette}
          >
            <Search className="size-5" />
          </Button>

          <Button
            onClick={openSubmit}
            size="sm"
            className="hidden h-9 rounded-xl px-3.5 text-sm font-semibold sm:inline-flex"
          >
            <Plus className="size-4" strokeWidth={2.6} />
            Add
          </Button>

          <NotificationBell />
          <ThemeToggle />

          <div className="lg:hidden">
            <UserMenu reviewer={reviewer?.isReviewer} />
          </div>
        </div>
      </div>
    </header>
  );
}
