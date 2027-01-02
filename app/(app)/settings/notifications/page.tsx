import { NotificationPreferencesForm } from "@/components/settings/notification-preferences-form";
import { requireOnboarded } from "@/lib/auth/guards";

export const metadata = { title: "Notification settings" };

export default async function NotificationSettingsPage() {
  await requireOnboarded("/settings/notifications");

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
          OpenDoor / Settings
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight">
          Notification settings
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Control deadline reminders, match-drop alerts, and channel delivery.
        </p>
      </div>
      <NotificationPreferencesForm />
    </div>
  );
}
