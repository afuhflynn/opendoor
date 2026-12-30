"use client";

import { useMutation, useQuery } from "convex/react";
import {
  Bell,
  CalendarClock,
  CheckCheck,
  Eye,
  MailOpen,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/convex/_generated/api";
import { safeInternalHref } from "@/lib/notifications/timing";
import { cn } from "@/lib/utils";

export function NotificationList({ onNavigate }: { onNavigate?: () => void }) {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const data = useQuery(api.notificationSettings.inbox, { unreadOnly });
  const setRead = useMutation(api.notificationSettings.setRead);
  const markAll = useMutation(api.notificationSettings.markAllRead);

  async function run(action: () => Promise<unknown>) {
    try {
      await action();
    } catch {
      toast.error("Could not update your notifications. Try again.");
    }
  }

  return (
    <div className="flex min-h-0 w-full min-w-0 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <fieldset className="flex items-center gap-1">
          <legend className="sr-only">Filter notifications</legend>
          {[false, true].map((value) => (
            <button
              key={String(value)}
              type="button"
              aria-pressed={unreadOnly === value}
              onClick={() => setUnreadOnly(value)}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm focus-visible:outline-2 focus-visible:outline-ring",
                unreadOnly === value
                  ? "bg-accent font-medium text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {value ? "Unread" : "All"}
            </button>
          ))}
        </fieldset>
        <Button
          variant="ghost"
          size="sm"
          disabled={!data?.unread}
          onClick={() => run(() => markAll({}))}
        >
          <CheckCheck className="size-4" aria-hidden="true" />
          Mark all as read
        </Button>
      </div>

      <div className="max-h-[min(28rem,65vh)] overflow-y-auto">
        {data === undefined ? (
          <div className="space-y-3 p-4">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : !data.signedIn ? (
          <p className="p-6 text-sm text-muted-foreground">
            <Link href="/sign-in" className="text-secondary underline">
              Sign in
            </Link>{" "}
            to see your notifications.
          </p>
        ) : data.items.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <Bell
              className="mx-auto size-6 text-muted-foreground"
              aria-hidden="true"
            />
            <p className="mt-3 font-display text-xl">
              {unreadOnly ? "You're all caught up" : "No notifications yet"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Deadline reminders, match drops and source changes will appear
              here.
            </p>
          </div>
        ) : (
          <ul>
            {data.items.map((item) => {
              const unread = item.readAt === undefined;
              const Icon =
                item.type === "deadline_soon"
                  ? CalendarClock
                  : item.type === "source_changed"
                    ? Eye
                    : Sparkles;
              return (
                <li
                  key={item._id}
                  className={cn(
                    "border-b border-border px-4 py-3 last:border-b-0",
                    unread && "bg-accent/40",
                  )}
                >
                  <div className="flex gap-3">
                    <Icon
                      className="mt-0.5 size-4 shrink-0 text-secondary"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <Link
                        href={safeInternalHref(item.href)}
                        onClick={() => {
                          if (unread) {
                            void run(() =>
                              setRead({ notificationId: item._id, read: true }),
                            );
                          }
                          onNavigate?.();
                        }}
                        className="block rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <span className="flex items-start justify-between gap-2">
                          <span
                            className={cn(
                              "text-sm break-words",
                              unread ? "font-semibold" : "font-medium",
                            )}
                          >
                            {item.title}
                          </span>
                          {unread ? (
                            <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary">
                              <span className="sr-only">Unread</span>
                            </span>
                          ) : null}
                        </span>
                        <span className="mt-1 block text-sm leading-5 break-words text-muted-foreground">
                          {item.body}
                        </span>
                      </Link>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <time
                          dateTime={new Date(item.createdAt).toISOString()}
                          className="font-mono text-xs text-muted-foreground"
                        >
                          {new Date(item.createdAt).toLocaleString(undefined, {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </time>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 text-xs text-secondary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                          onClick={() =>
                            run(() =>
                              setRead({
                                notificationId: item._id,
                                read: unread,
                              }),
                            )
                          }
                        >
                          {unread ? (
                            <CheckCheck
                              className="size-3.5"
                              aria-hidden="true"
                            />
                          ) : (
                            <MailOpen className="size-3.5" aria-hidden="true" />
                          )}
                          {unread ? "Mark as read" : "Mark as unread"}
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-sm">
        <Link
          href="/notifications"
          onClick={onNavigate}
          className="text-secondary hover:underline"
        >
          View all notifications
        </Link>
        <Link
          href="/settings/notifications"
          onClick={onNavigate}
          className="text-secondary hover:underline"
        >
          Preferences
        </Link>
      </div>
    </div>
  );
}

function ConnectedBell() {
  const data = useQuery(api.notificationSettings.inbox, {});
  const [open, setOpen] = useState(false);
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const update = () => {
      setMobile(media.matches);
      setOpen(false);
    };
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const unread = data?.unread ?? 0;
  const trigger = (
    <Button
      variant="outline"
      size="icon"
      className="relative"
      aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
    >
      <Bell className="size-4" aria-hidden="true" />
      {unread > 0 ? (
        <span
          aria-hidden="true"
          className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 font-mono text-[10px] font-semibold text-primary-foreground"
        >
          {unread > 99 ? "99+" : unread}
        </span>
      ) : null}
    </Button>
  );

  if (mobile) {
    return (
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger render={trigger} />
        <SheetContent
          side="right"
          className="w-full gap-0 overflow-hidden data-[side=right]:w-full data-[side=right]:max-w-full"
        >
          <SheetHeader className="pr-12">
            <SheetTitle className="font-display text-2xl">
              Notifications
            </SheetTitle>
            <SheetDescription>
              {unread ? `${unread} unread` : "All caught up"}
            </SheetDescription>
          </SheetHeader>
          <NotificationList onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={trigger} />
      <PopoverContent
        align="end"
        className="w-[min(26rem,calc(100vw-2rem))] gap-0 overflow-hidden p-0"
      >
        <PopoverTitle className="px-4 pt-4 pb-1 font-display text-xl">
          Notifications
        </PopoverTitle>
        <NotificationList onNavigate={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
}

/** Standalone bell; P4 can mount it in the shared app shell. */
export function NotificationBell() {
  if (!process.env.NEXT_PUBLIC_CONVEX_URL) return null;
  return <ConnectedBell />;
}

export function NotificationInbox() {
  if (!process.env.NEXT_PUBLIC_CONVEX_URL) {
    return (
      <p className="border border-border bg-card p-6 text-sm text-muted-foreground">
        Notifications are currently unavailable.
      </p>
    );
  }
  return (
    <section
      aria-label="Notification inbox"
      className="border border-border bg-card"
    >
      <NotificationList />
    </section>
  );
}
