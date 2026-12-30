export const metadata = { title: "Notification settings" };

export default function NotificationSettingsPage() {
  return (
    <main className="grain min-h-screen bg-background px-6 py-10 md:px-10">
      <div className="mx-auto max-w-3xl space-y-4">
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
          OpenDoor / Settings
        </p>
        <h1 className="font-display text-4xl tracking-tight">
          Notification settings
        </h1>
        <p className="text-sm leading-6 text-muted-foreground">
          Channel preferences (email, Telegram/WhatsApp), deadline lead days,
          and quiet hours will be configured here in P6.
        </p>
      </div>
    </main>
  );
}
