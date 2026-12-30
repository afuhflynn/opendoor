import { DeleteAccount } from "@/components/notifications/delete-account";
import { NotificationPageFrame } from "@/components/notifications/page-frame";
import { NotificationSettingsForm } from "@/components/notifications/settings-form";

export const metadata = { title: "Notification settings" };

export default function Page() {
  return (
    <NotificationPageFrame
      label="OpenDoor / Settings"
      title="Notification settings"
      description="Choose how OpenDoor reaches you, when to receive deadline reminders, and when to pause messages."
    >
      <NotificationSettingsForm />
      <DeleteAccount />
    </NotificationPageFrame>
  );
}
