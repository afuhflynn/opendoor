"use client";

import { useQuery } from "convex/react";
import {
  Bookmark,
  Briefcase,
  Compass,
  LayoutDashboard,
  Menu,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandWordmark } from "@/components/app-shell/brand";
import {
  isNavActive,
  NAV_ITEMS,
  SETTINGS_NAV_ITEMS,
} from "@/components/app-shell/nav-config";
import { UserMenu } from "@/components/app-shell/user-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { api } from "@/convex/_generated/api";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/opportunities", label: "Discover", icon: Compass },
  { href: "/saved", label: "Saved", icon: Bookmark },
  { href: "/applications", label: "Apply", icon: Briefcase },
];

export function MobileNav({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const pathname = usePathname();
  const reviewer = useQuery(api.review.reviewerStatus);

  return (
    <>
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/92 backdrop-blur-xl lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        aria-label="Mobile primary navigation"
      >
        <div className="grid grid-cols-5">
          {TABS.map((tab) => {
            const active = isNavActive(pathname, tab);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-1 py-2.5 text-[10px] font-semibold transition-colors",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <tab.icon
                  className="size-[22px]"
                  strokeWidth={active ? 2.5 : 2}
                />
                {tab.label}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => onOpenChange(true)}
            className="flex flex-col items-center gap-1 py-2.5 text-[10px] font-semibold text-muted-foreground transition-colors hover:text-foreground"
            aria-label="Open all sections"
          >
            <Menu className="size-[22px]" />
            More
          </button>
        </div>
      </nav>

      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          className="w-[86vw] max-w-sm gap-0 overflow-y-auto p-0"
        >
          <SheetTitle className="sr-only">OpenDoor navigation</SheetTitle>
          <SheetDescription className="sr-only">
            All sections, settings and account actions.
          </SheetDescription>

          <div className="border-b border-border p-5">
            <BrandWordmark href="/dashboard" />
          </div>

          <nav className="flex-1 space-y-0.5 p-3" aria-label="All sections">
            {NAV_ITEMS.filter(
              (item) => !item.reviewerOnly || reviewer?.isReviewer,
            ).map((item) => {
              if (item.soon) {
                return (
                  <div
                    key={item.href}
                    aria-disabled="true"
                    className="flex cursor-not-allowed items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-medium text-foreground/40"
                  >
                    <item.icon className="size-5" />
                    <span className="flex-1">{item.label}</span>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                      Soon
                    </span>
                  </div>
                );
              }
              const active = isNavActive(pathname, item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => onOpenChange(false)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-medium transition-colors",
                    active
                      ? "bg-sidebar-accent font-semibold text-foreground"
                      : "text-foreground/75 hover:bg-muted",
                  )}
                >
                  <item.icon
                    className={cn(
                      "size-5",
                      active ? "text-primary" : "text-muted-foreground",
                    )}
                  />
                  {item.label}
                </Link>
              );
            })}

            <div className="my-2 border-t border-border" />

            {SETTINGS_NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => onOpenChange(false)}
                className="flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-medium text-foreground/75 transition-colors hover:bg-muted"
              >
                <item.icon className="size-5 text-muted-foreground" />
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="border-t border-border p-3">
            <UserMenu variant="row" reviewer={reviewer?.isReviewer} />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
