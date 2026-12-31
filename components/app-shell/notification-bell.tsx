"use client";

import { useMutation, useQuery } from "convex/react";
import {
  Bell,
  CheckCheck,
  Clock,
  DoorOpen,
  Gift,
  Info,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const TYPE_ICON: Record<string, typeof Bell> = {
  deadline_soon: Clock,
  source_changed: RefreshCw,
  new_match: Sparkles,
  match_drop_ready: Gift,
  onboarding_followup: DoorOpen,
  system: Info,
};

const TYPE_TONE: Record<string, string> = {
  deadline_soon: "text-potentially-eligible bg-potentially-eligible/10",
  source_changed: "text-secondary bg-secondary/10",
  new_match: "text-primary bg-primary/10",
  match_drop_ready: "text-eligible bg-eligible/10",
  onboarding_followup: "text-primary bg-primary/10",
  system: "text-muted-foreground bg-muted",
};

export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const unread = useQuery(api.notifications.unreadCount);
  const notifications = useQuery(api.notifications.listMine, { limit: 20 });
  const markRead = useMutation(api.notifications.markRead);
  const markAllRead = useMutation(api.notifications.markAllRead);
  const generateReminders = useMutation(api.notifications.generateMyReminders);
  const [checking, setChecking] = useState(false);

  const count = unread ?? 0;

  async function checkReminders() {
    setChecking(true);
    try {
      const created = await generateReminders({});
      if (created > 0)
        toast.success(
          `${created} new deadline reminder${created === 1 ? "" : "s"}.`,
        );
      else toast.info("You’re up to date — no new reminders.");
    } catch {
      toast.error("Could not check reminders.");
    } finally {
      setChecking(false);
    }
  }

  async function openNotification(notification: Doc<"notifications">) {
    if (notification.readAt === undefined) {
      await markRead({ notificationId: notification._id }).catch(() => {});
    }
    setOpen(false);
    if (notification.href) router.push(notification.href);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="relative text-muted-foreground"
            aria-label={
              count > 0 ? `Notifications (${count} unread)` : "Notifications"
            }
          />
        }
      >
        <Bell className="size-[18px]" />
        {count > 0 ? (
          <span className="absolute top-1 right-1 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[9px] font-bold leading-4 text-primary-foreground ring-2 ring-background">
            {count > 99 ? "99+" : count}
          </span>
        ) : null}
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={10}
        className="w-[min(24rem,calc(100vw-2rem))] gap-0 overflow-hidden rounded-2xl p-0 shadow-float"
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <p className="font-display text-base font-semibold">Notifications</p>
          <Button
            variant="ghost"
            size="xs"
            className="text-muted-foreground"
            disabled={count === 0}
            onClick={() => void markAllRead().catch(() => {})}
          >
            <CheckCheck className="size-3.5" /> Mark all read
          </Button>
        </div>

        <div className="max-h-[26rem] overflow-y-auto">
          {notifications === undefined ? (
            <div className="space-y-3 p-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex gap-3">
                  <Skeleton className="size-9 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3.5 w-3/4" />
                    <Skeleton className="h-3 w-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
              <span className="grid size-11 place-items-center rounded-full bg-muted text-muted-foreground">
                <Bell className="size-5" />
              </span>
              <p className="text-sm font-medium">You’re all caught up</p>
              <p className="text-xs leading-5 text-muted-foreground">
                Deadline reminders, match drops and source changes will appear
                here.
              </p>
            </div>
          ) : (
            <ul className="py-1">
              {notifications.map((notification) => {
                const Icon = TYPE_ICON[notification.type] ?? Bell;
                const tone = TYPE_TONE[notification.type] ?? TYPE_TONE.system;
                const unreadItem = notification.readAt === undefined;
                return (
                  <li key={notification._id}>
                    <button
                      type="button"
                      onClick={() => void openNotification(notification)}
                      className={cn(
                        "flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/70 focus-visible:bg-muted focus-visible:outline-none",
                        unreadItem && "bg-primary/[0.045]",
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 grid size-9 shrink-0 place-items-center rounded-full",
                          tone,
                        )}
                      >
                        <Icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-2">
                          <span
                            className={cn(
                              "text-sm leading-5",
                              unreadItem
                                ? "font-semibold text-foreground"
                                : "font-medium text-foreground/85",
                            )}
                          >
                            {notification.title}
                          </span>
                          {unreadItem ? (
                            <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />
                          ) : null}
                        </span>
                        <span className="mt-0.5 line-clamp-2 block text-xs leading-5 text-muted-foreground">
                          {notification.body}
                        </span>
                        <span className="mt-1 block font-mono text-[10px] uppercase tracking-wide text-muted-foreground/80">
                          {relativeTime(notification.createdAt)}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className="border-t border-border p-2">
          <button
            type="button"
            onClick={() => void checkReminders()}
            disabled={checking}
            className="flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-primary transition-colors hover:bg-primary/10 disabled:opacity-60"
          >
            <RefreshCw className={cn("size-3.5", checking && "animate-spin")} />
            {checking ? "Checking…" : "Check deadline reminders"}
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
