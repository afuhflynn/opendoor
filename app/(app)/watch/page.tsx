import { NotificationPageFrame } from "@/components/notifications/page-frame";
import { WatchTimeline } from "@/components/watch/watch-timeline";

export const metadata = { title: "Opportunity Watch" };

export default function Page() {
  return (
    <NotificationPageFrame
      label="OpenDoor / Watch"
      title="Opportunity Watch"
      description="Follow the original sources of your saved opportunities and applications. Every detected change is recorded with its source."
    >
      <WatchTimeline />
    </NotificationPageFrame>
  );
}
