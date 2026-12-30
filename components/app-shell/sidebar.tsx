"use client";

import { useQuery } from "convex/react";
import { Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { cn } from "@/lib/utils";
import { BrandWordmark } from "./brand";
import { isNavActive, NAV_ITEMS } from "./nav-config";
import { useShellActions } from "./shell-context";
import { UserMenu } from "./user-menu";

export function Sidebar() {
  const pathname = usePathname();
  const { openSubmit } = useShellActions();

  const saved = useQuery(api.saved.listMine);
  const applications = useQuery(api.applications.listMine);
  const reviewer = useQuery(api.review.reviewerStatus);

  const savedCount = saved?.length ?? 0;
  const watchCount = saved?.filter((row) => row.saved.watchEnabled).length ?? 0;
  const activeApplications =
    applications?.filter(
      (row) =>
        row.application.stage !== "accepted" &&
        row.application.stage !== "rejected",
    ).length ?? 0;

  const counts: Record<string, number> = {
    "/saved": savedCount,
    "/applications": activeApplications,
    "/watch": watchCount,
  };

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[280px] p-3 pr-0 lg:block">
      <div className="flex h-full flex-col overflow-hidden rounded-3xl border border-sidebar-border bg-sidebar shadow-soft">
        <div className="px-5 pt-5 pb-4">
          <BrandWordmark href="/dashboard" />
        </div>

        <div className="px-3 pb-2">
          <Button
            onClick={openSubmit}
            className="h-11 w-full rounded-2xl text-[15px] font-semibold shadow-soft transition-transform duration-150 hover:-translate-y-0.5"
          >
            <Plus className="size-[18px]" strokeWidth={2.6} />
            Add opportunity
          </Button>
        </div>

        <nav
          className="no-scrollbar flex-1 space-y-0.5 overflow-y-auto px-3 py-3"
          aria-label="Primary navigation"
        >
          {NAV_ITEMS.filter(
            (item) => !item.reviewerOnly || reviewer?.isReviewer,
          ).map((item) => {
            if (item.soon) {
              return (
                <div
                  key={item.href}
                  aria-disabled="true"
                  className="flex cursor-not-allowed items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-sidebar-foreground/40"
                >
                  <item.icon className="size-[18px] shrink-0" />
                  <span className="flex-1 truncate">{item.label}</span>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Soon
                  </span>
                </div>
              );
            }

            const active = isNavActive(pathname, item);
            const count = counts[item.href];

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150",
                  active
                    ? "bg-sidebar-accent text-sidebar-foreground shadow-[inset_0_0_0_1px_var(--sidebar-border)]"
                    : "text-sidebar-foreground/65 hover:bg-sidebar-accent/70 hover:text-sidebar-foreground",
                )}
              >
                <item.icon
                  className={cn(
                    "size-[18px] shrink-0 transition-colors",
                    active
                      ? "text-primary"
                      : "text-muted-foreground group-hover:text-foreground",
                  )}
                  strokeWidth={active ? 2.4 : 2}
                />
                <span className="flex-1 truncate">{item.label}</span>
                {count ? (
                  <span className="rounded-full border border-sidebar-border bg-background/70 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-muted-foreground">
                    {count}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-sidebar-border/80 p-3">
          <UserMenu variant="row" reviewer={reviewer?.isReviewer} />
        </div>
      </div>
    </aside>
  );
}
