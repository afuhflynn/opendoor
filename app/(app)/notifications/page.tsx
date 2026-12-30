import { NotificationInbox } from "@/components/notifications/notification-bell";
import { NotificationPageFrame } from "@/components/notifications/page-frame";

export const metadata = { title: "Notifications" };

export default function Page() {
  return (
    <NotificationPageFrame
      label="OpenDoor / Inbox"
      title="Notifications"
      description="Your deadline reminders, match drops and changes to opportunities you're following."
    >
      <NotificationInbox />
    </NotificationPageFrame>
  );
}
