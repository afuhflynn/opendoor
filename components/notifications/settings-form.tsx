"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import { Copy, ExternalLink, Plus, Send, X } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { api } from "@/convex/_generated/api";

type Settings = NonNullable<
  FunctionReturnType<typeof api.notificationSettings.get>
>;

export function errorMessage(error: unknown, fallback: string) {
  if (error instanceof ConvexError) {
    const data = error.data as { message?: string } | string;
    if (typeof data === "string") return data;
    if (data?.message) return data.message;
  }
  return fallback;
}

const inputClass =
  "h-10 w-full min-w-0 rounded-md border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60";

function dayLabel(day: number) {
  if (day === 0) return "On the deadline day";
  return day + (day === 1 ? " day before" : " days before");
}

function PreferencesForm({ settings }: { settings: Settings }) {
  const [draft, setDraft] = useState(settings.preferences);
  const [customDay, setCustomDay] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const save = useMutation(api.notificationSettings.save);
  const linked = Boolean(settings.telegram);

  // Keep the Telegram toggle in sync when linking completes in another app.
  useEffect(() => {
    setDraft((current) => ({
      ...current,
      telegramEnabled: settings.preferences.telegramEnabled,
    }));
  }, [settings.preferences.telegramEnabled]);

  const days = Array.from(
    new Set([14, 7, 3, 1, 0, ...draft.deadlineLeadDays]),
  ).sort((a, b) => b - a);
  const zones =
    typeof Intl.supportedValuesOf === "function"
      ? Array.from(
          new Set([
            "UTC",
            "Africa/Douala",
            draft.timezone,
            ...Intl.supportedValuesOf("timeZone"),
          ]),
        ).sort()
      : Array.from(new Set(["UTC", draft.timezone]));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      await save({
        ...draft,
        telegramEnabled: linked && draft.telegramEnabled,
      });
      toast.success("Notification preferences saved.");
    } catch (err) {
      setError(errorMessage(err, "Could not save your preferences."));
    } finally {
      setSaving(false);
    }
  }

  function addDay() {
    const day = Number(customDay);
    if (
      customDay.trim() === "" ||
      !Number.isInteger(day) ||
      day < 0 ||
      day > 30
    ) {
      setError("Enter a whole number of days from 0 to 30.");
      return;
    }
    if (
      !draft.deadlineLeadDays.includes(day) &&
      draft.deadlineLeadDays.length >= 10
    ) {
      setError("You can choose up to 10 reminders.");
      return;
    }
    setError("");
    setDraft({
      ...draft,
      deadlineLeadDays: Array.from(new Set([...draft.deadlineLeadDays, day])),
    });
    setCustomDay("");
  }

  const channels = [
    {
      key: "inAppEnabled" as const,
      title: "In-app",
      description: "Show updates in your OpenDoor notification inbox.",
      disabled: false,
    },
    {
      key: "emailEnabled" as const,
      title: "Email",
      description:
        "Send deadline reminders, match drops and source changes to your email.",
      disabled: false,
    },
    {
      key: "telegramEnabled" as const,
      title: "Telegram",
      description: linked
        ? "Send updates to your linked Telegram chat."
        : "Link Telegram below to receive updates there.",
      disabled: !linked,
    },
  ];

  return (
    <form onSubmit={submit} className="space-y-6">
      <section className="border border-border bg-card p-5 sm:p-6">
        <h2 className="font-display text-2xl">01. Channels</h2>
        <div className="mt-4 divide-y divide-border">
          {channels.map((channel) => (
            <div
              key={channel.key}
              className="flex items-center justify-between gap-4 py-4"
            >
              <div className="min-w-0">
                <label htmlFor={channel.key} className="text-sm font-medium">
                  {channel.title}
                </label>
                <p className="mt-1 text-sm leading-5 text-muted-foreground">
                  {channel.description}
                </p>
              </div>
              <Switch
                id={channel.key}
                aria-label={channel.title}
                checked={draft[channel.key]}
                disabled={channel.disabled}
                onCheckedChange={(checked) =>
                  setDraft({ ...draft, [channel.key]: checked })
                }
              />
            </div>
          ))}
          <div className="flex items-center justify-between gap-4 pt-4">
            <div>
              <p className="text-sm font-medium">WhatsApp</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Not available yet.
              </p>
            </div>
            <Switch aria-label="WhatsApp" checked={false} disabled />
          </div>
        </div>
        <p className="mt-4 text-xs leading-5 text-muted-foreground">
          Account security emails, such as verification and password reset, are
          still sent.
        </p>
      </section>

      <section className="border border-border bg-card p-5 sm:p-6">
        <h2 className="font-display text-2xl">02. Deadline reminders</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Reminders start at 8:00 in your time zone for saved opportunities and
          applications you're preparing. Clear all options to turn reminders
          off.
        </p>
        <fieldset className="mt-4 grid gap-2 sm:grid-cols-2">
          <legend className="sr-only">Reminder days</legend>
          {days.map((day) => {
            const checked = draft.deadlineLeadDays.includes(day);
            return (
              <label
                key={day}
                className="flex cursor-pointer items-center gap-3 border border-border px-3 py-2.5 text-sm"
              >
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={checked}
                  onChange={() => {
                    if (!checked && draft.deadlineLeadDays.length >= 10) {
                      setError("You can choose up to 10 reminders.");
                      return;
                    }
                    setDraft({
                      ...draft,
                      deadlineLeadDays: checked
                        ? draft.deadlineLeadDays.filter((d) => d !== day)
                        : [...draft.deadlineLeadDays, day],
                    });
                  }}
                />
                {dayLabel(day)}
              </label>
            );
          })}
        </fieldset>
        <div className="mt-4 flex flex-wrap items-end gap-2">
          <div className="w-full sm:w-48">
            <label htmlFor="custom-day" className="mb-1 block text-sm">
              Another reminder (0–30 days)
            </label>
            <input
              id="custom-day"
              type="number"
              min={0}
              max={30}
              step={1}
              value={customDay}
              onChange={(e) => setCustomDay(e.target.value)}
              className={inputClass}
            />
          </div>
          <Button
            type="button"
            variant="outline"
            className="h-10"
            onClick={addDay}
          >
            <Plus className="size-4" aria-hidden="true" /> Add reminder
          </Button>
        </div>
      </section>

      <section className="border border-border bg-card p-5 sm:p-6">
        <h2 className="font-display text-2xl">03. Time zone and quiet hours</h2>
        <div className="mt-4 space-y-4">
          <div>
            <label htmlFor="timezone" className="mb-1 block text-sm">
              Time zone
            </label>
            <select
              id="timezone"
              value={draft.timezone}
              onChange={(e) => setDraft({ ...draft, timezone: e.target.value })}
              className={inputClass}
            >
              {zones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone.replace(/_/g, " ")}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="mt-2 text-xs text-secondary underline-offset-4 hover:underline"
              onClick={() =>
                setDraft({
                  ...draft,
                  timezone:
                    Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
                })
              }
            >
              Use this device's time zone
            </button>
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
            <div>
              <label htmlFor="quiet-enabled" className="text-sm font-medium">
                Quiet hours
              </label>
              <p className="mt-1 text-sm text-muted-foreground">
                Hold email and Telegram messages until quiet hours end.
              </p>
            </div>
            <Switch
              id="quiet-enabled"
              aria-label="Quiet hours"
              checked={Boolean(draft.quietHoursStart && draft.quietHoursEnd)}
              onCheckedChange={(checked) =>
                setDraft({
                  ...draft,
                  quietHoursStart: checked ? "22:00" : "",
                  quietHoursEnd: checked ? "08:00" : "",
                })
              }
            />
          </div>
          {draft.quietHoursStart && draft.quietHoursEnd ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="quiet-start" className="mb-1 block text-sm">
                  Starts
                </label>
                <input
                  id="quiet-start"
                  type="time"
                  required
                  value={draft.quietHoursStart}
                  onChange={(e) =>
                    setDraft({ ...draft, quietHoursStart: e.target.value })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="quiet-end" className="mb-1 block text-sm">
                  Ends
                </label>
                <input
                  id="quiet-end"
                  type="time"
                  required
                  value={draft.quietHoursEnd}
                  onChange={(e) =>
                    setDraft({ ...draft, quietHoursEnd: e.target.value })
                  }
                  className={inputClass}
                />
              </div>
            </div>
          ) : null}
        </div>
      </section>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit" className="h-10 px-5" disabled={saving}>
        {saving ? "Saving..." : "Save preferences"}
      </Button>
    </form>
  );
}

function TelegramLink({ settings }: { settings: Settings }) {
  const start = useMutation(api.notificationSettings.startTelegramLink);
  const unlink = useMutation(api.notificationSettings.unlinkTelegram);
  const [handle, setHandle] = useState("");
  const [code, setCode] = useState<{ value: string; expiresAt: number } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!code) return;
    const id = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, [code]);

  const bot = /^[A-Za-z0-9_]{3,64}$/.test(settings.botUsername)
    ? settings.botUsername
    : "";

  async function generate() {
    setBusy(true);
    try {
      const result = await start({
        ...(handle.trim() ? { handle: handle.trim() } : {}),
      });
      if (result.available) {
        setCode({ value: result.code, expiresAt: result.expiresAt });
        setNow(Date.now());
      } else {
        toast.error("Telegram linking is currently unavailable.");
      }
    } catch (error) {
      toast.error(errorMessage(error, "Could not create a linking code."));
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    try {
      await unlink({});
      setCode(null);
      toast.success("Telegram disconnected.");
    } catch {
      toast.error("Could not disconnect Telegram.");
    } finally {
      setBusy(false);
    }
  }

  const activeCode =
    code &&
    settings.pendingLinkExpiresAt === code.expiresAt &&
    code.expiresAt > now
      ? code
      : null;

  return (
    <section className="border border-border bg-card p-5 sm:p-6">
      <div className="flex items-center gap-2">
        <Send className="size-5 text-secondary" aria-hidden="true" />
        <h2 className="font-display text-2xl">04. Link Telegram</h2>
      </div>
      {settings.telegram ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 text-sm break-words">
            Linked to{" "}
            <strong>
              {settings.telegram.handle
                ? `@${settings.telegram.handle.replace(/^@/, "")}`
                : "your Telegram chat"}
            </strong>
            .
          </p>
          <Button variant="outline" disabled={busy} onClick={disconnect}>
            <X className="size-4" aria-hidden="true" /> Disconnect
          </Button>
        </div>
      ) : !settings.telegramAvailable ? (
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Telegram is currently unavailable. You can continue to receive in-app
          and email notifications.
        </p>
      ) : (
        <div className="mt-3 space-y-4">
          <p className="text-sm leading-6 text-muted-foreground">
            Create a one-time code and send it to the OpenDoor bot in a private
            Telegram chat. This page updates when the chat is linked.
          </p>
          {activeCode ? (
            <div className="space-y-3 border border-border bg-background p-4">
              <p className="text-sm">Send this message to the bot:</p>
              <p className="font-mono text-xl tracking-wider break-all select-all">
                {`LINK-${activeCode.value}`}
              </p>
              <p className="text-xs text-muted-foreground">
                Expires at{" "}
                {new Date(activeCode.expiresAt).toLocaleTimeString(undefined, {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
                . Don't share this code.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        `LINK-${activeCode.value}`,
                      );
                      toast.success("Code copied.");
                    } catch {
                      toast.error("Could not copy the code.");
                    }
                  }}
                >
                  <Copy className="size-4" aria-hidden="true" /> Copy code
                </Button>
                {bot ? (
                  <a
                    href={`https://t.me/${bot}?start=${activeCode.value}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8 items-center gap-2 rounded-md border border-border px-3 text-sm hover:bg-accent"
                  >
                    Open Telegram{" "}
                    <ExternalLink className="size-4" aria-hidden="true" />
                  </a>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-end gap-2">
              <div className="w-full min-w-0 sm:w-72">
                <label htmlFor="telegram-handle" className="mb-1 block text-sm">
                  Telegram username (optional)
                </label>
                <input
                  id="telegram-handle"
                  value={handle}
                  maxLength={65}
                  onChange={(e) => setHandle(e.target.value)}
                  placeholder="@username"
                  autoComplete="off"
                  className={inputClass}
                />
              </div>
              <Button
                type="button"
                className="h-10"
                disabled={busy}
                onClick={generate}
              >
                Create linking code
              </Button>
            </div>
          )}
          {code && !activeCode ? (
            <p className="text-sm text-muted-foreground">
              That code expired. Create a new one to continue.
            </p>
          ) : null}
        </div>
      )}
    </section>
  );
}

function ConnectedSettings() {
  const settings = useQuery(api.notificationSettings.get, {});
  if (settings === undefined) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  if (!settings) {
    return (
      <p className="text-sm text-muted-foreground">
        Sign in to manage your notifications.
      </p>
    );
  }
  return (
    <div className="space-y-6">
      <PreferencesForm settings={settings} />
      <TelegramLink settings={settings} />
    </div>
  );
}

export function NotificationSettingsForm() {
  if (!process.env.NEXT_PUBLIC_CONVEX_URL) {
    return (
      <p className="text-sm text-muted-foreground">
        Notification settings are currently unavailable.
      </p>
    );
  }
  return <ConnectedSettings />;
}
