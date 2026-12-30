import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import { deadlineReminders } from "@/inngest/functions/deadline-reminders";
import {
  dispatchNotification,
  notificationRecovery,
} from "@/inngest/functions/dispatch-notification";
import { ingestOpportunity } from "@/inngest/functions/ingest-opportunity";
import {
  matchDropRecovery,
  onboardingFollowup,
} from "@/inngest/functions/onboarding-followup";
import {
  watchRefresh,
  watchRefreshSource,
} from "@/inngest/functions/watch-refresh";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [
    onboardingFollowup,
    ingestOpportunity,
    dispatchNotification,
    notificationRecovery,
    deadlineReminders,
    matchDropRecovery,
    watchRefresh,
    watchRefreshSource,
  ],
});
