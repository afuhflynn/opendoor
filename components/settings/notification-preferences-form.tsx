"use client";

import { useMutation, useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { api } from "@/convex/_generated/api";

const LEAD_OPTIONS = [1, 3, 7, 14] as const;

export function NotificationPreferencesForm() {
  const prefs = useQuery(api.notifications.getPreferences);
  const update = useMutation(api.notifications.updatePreferences);
  const [saving, setSaving] = useState(false);

  const [emailEnabled, setEmailEnabled] = useState(true);
  const [inAppEnabled, setInAppEnabled] = useState(true);
  const [telegramEnabled, setTelegramEnabled] = useState(false);
  const [telegramChatId, setTelegramChatId] = useState("");
  const [whatsappEnabled, setWhatsappEnabled] = useState(false);
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [deadlineLeadDays, setDeadlineLeadDays] = useState<number[]>([7, 3, 1]);
  const [quietHoursStart, setQuietHoursStart] = useState("");
  const [quietHoursEnd, setQuietHoursEnd] = useState("");
  const [timezone, setTimezone] = useState(
    Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  );

  useEffect(() => {
    if (!prefs) return;
    setEmailEnabled(prefs.emailEnabled);
    setInAppEnabled(prefs.inAppEnabled);
    setTelegramEnabled(prefs.telegramEnabled);
    setTelegramChatId(prefs.telegramChatId ?? "");
    setWhatsappEnabled(prefs.whatsappEnabled);
    setWhatsappNumber(prefs.whatsappNumber ?? "");
    setDeadlineLeadDays(
      prefs.deadlineLeadDays?.length ? prefs.deadlineLeadDays : [7, 3, 1],
    );
    setQuietHoursStart(prefs.quietHoursStart ?? "");
    setQuietHoursEnd(prefs.quietHoursEnd ?? "");
    setTimezone(prefs.timezone || "UTC");
  }, [prefs]);

  function toggleLead(day: number) {
    setDeadlineLeadDays((prev) =>
      prev.includes(day)
        ? prev.filter((d) => d !== day)
        : [...prev, day].sort((a, b) => a - b),
    );
  }

  async function save() {
    setSaving(true);
    try {
      await update({
        emailEnabled,
        inAppEnabled,
        telegramEnabled,
        telegramChatId,
        whatsappEnabled,
        whatsappNumber,
        deadlineLeadDays,
        quietHoursStart: quietHoursStart || undefined,
        quietHoursEnd: quietHoursEnd || undefined,
        timezone,
      });
      toast.success("Notification preferences saved.");
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Could not save preferences.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card className="border-border/70">
        <CardHeader>
          <CardTitle className="font-display text-xl">Channels</CardTitle>
          <CardDescription>
            Choose where OpenDoor reaches you. In-app is always available.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <Label htmlFor="inapp">In-app notifications</Label>
              <p className="text-xs text-muted-foreground">
                Bell inbox, match drops, and reminders inside OpenDoor.
              </p>
            </div>
            <Switch
              id="inapp"
              checked={inAppEnabled}
              onCheckedChange={setInAppEnabled}
            />
          </div>
          <div className="flex items-center justify-between gap-4">
            <div>
              <Label htmlFor="email">Email</Label>
              <p className="text-xs text-muted-foreground">
                Deadline reminders and match drops via Resend. Requires
                RESEND_API_KEY on the server.
              </p>
            </div>
            <Switch
              id="email"
              checked={emailEnabled}
              onCheckedChange={setEmailEnabled}
            />
          </div>
          <div className="space-y-3 rounded-2xl border border-border/70 p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <Label htmlFor="telegram">Telegram (Photon)</Label>
                <p className="text-xs text-muted-foreground">
                  Optional. Sends alerts when Photon is configured.
                </p>
              </div>
              <Switch
                id="telegram"
                checked={telegramEnabled}
                onCheckedChange={setTelegramEnabled}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="telegramChatId">Telegram chat ID</Label>
              <Input
                id="telegramChatId"
                value={telegramChatId}
                onChange={(e) => setTelegramChatId(e.target.value)}
                placeholder="e.g. 123456789"
              />
            </div>
          </div>
          <div className="space-y-3 rounded-2xl border border-border/70 p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <Label htmlFor="whatsapp">WhatsApp (Photon)</Label>
                <p className="text-xs text-muted-foreground">
                  Optional. Gracefully skipped when not configured.
                </p>
              </div>
              <Switch
                id="whatsapp"
                checked={whatsappEnabled}
                onCheckedChange={setWhatsappEnabled}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="whatsappNumber">WhatsApp number</Label>
              <Input
                id="whatsappNumber"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="+237..."
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/70">
        <CardHeader>
          <CardTitle className="font-display text-xl">
            Deadline reminders
          </CardTitle>
          <CardDescription>
            Get nudged before deadlines close. We dedupe reminders per
            opportunity.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {LEAD_OPTIONS.map((day) => {
              const active = deadlineLeadDays.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleLead(day)}
                  className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${active ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted"}`}
                >
                  {day} day{day === 1 ? "" : "s"} before
                </button>
              );
            })}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="tz">Timezone</Label>
              <Input
                id="tz"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                placeholder="Africa/Douala"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="quietStart">Quiet hours start</Label>
              <Input
                id="quietStart"
                value={quietHoursStart}
                onChange={(e) => setQuietHoursStart(e.target.value)}
                placeholder="22:00"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="quietEnd">Quiet hours end</Label>
              <Input
                id="quietEnd"
                value={quietHoursEnd}
                onChange={(e) => setQuietHoursEnd(e.target.value)}
                placeholder="07:00"
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Quiet hours are stored for delivery preference (best-effort; cron
            timing may vary).
          </p>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button
          onClick={() => void save()}
          disabled={saving || prefs === undefined}
        >
          {saving ? "Saving..." : "Save preferences"}
        </Button>
      </div>
    </div>
  );
}
