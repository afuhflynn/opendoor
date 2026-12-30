import { requireOnboarded } from "@/lib/auth/guards";

export const metadata = { title: "Notification settings" };

export default async function NotificationSettingsPage() {
  await requireOnboarded("/settings/notifications");

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
        OpenDoor / Settings
      </p>
      <h1 className="font-display text-3xl font-bold tracking-tight">
        Notification settings
      </h1>
      <p className="text-sm leading-6 text-muted-foreground">
        Channel preferences (in-app, email, Telegram/WhatsApp), deadline lead
        days, digest frequency and quiet hours will be configured here in the
        notifications slice of Phase 4.
      </p>
    </div>
  );
}
