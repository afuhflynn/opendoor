import { inngest } from "@/inngest/client";
import { EVENT_NAMES } from "@/lib/contracts/events";
import { serviceCall } from "@/lib/research/serviceClient";

type TopMatch = {
  opportunityId: string;
  slug: string;
  title: string;
  organization: string;
  relevanceScore: number;
  relevanceReasons: string[];
  status: string;
};

export const onboardingFollowup = inngest.createFunction(
  {
    id: "onboarding-followup",
    triggers: { event: EVENT_NAMES.onboardingCompleted },
    retries: 2,
  },
  async ({ event, step }) => {
    const data = event.data as {
      userId?: string;
      firstMatchDropAt?: number;
      completedAt?: number;
    };
    const userId = data.userId;
    if (!userId) return { status: "skipped_no_user" };

    const firstMatchDropAt =
      data.firstMatchDropAt ?? Date.now() + 24 * 60 * 60 * 1000;
    const delayMs =
      process.env.NODE_ENV === "production"
        ? Math.max(0, firstMatchDropAt - Date.now())
        : 30_000;

    await step.sleep("wait-for-match-drop", delayMs);

    // Ensure matches are computed for this user (idempotent).
    await step.run("recompute-matches", async () => {
      return await serviceCall<{ assessed: number }>(
        "/service/matches/recompute-user",
        { userId },
      );
    });

    const matches = await step.run("load-top-matches", async () => {
      return await serviceCall<TopMatch[]>("/service/matches/top", {
        userId,
        limit: 5,
      });
    });

    const notification = await step.run(
      "create-match-drop-notification",
      async () => {
        const top = matches[0];
        const count = matches.length;
        const title =
          count > 0
            ? `Your match drop is ready — ${count} top ${count === 1 ? "opportunity" : "opportunities"}`
            : "Your match drop is ready";
        const body =
          count > 0
            ? top
              ? `Top pick: ${top.title} (${top.organization}). We ranked ${count} opportunities for your profile. Open your dashboard to see the full eligibility receipts.`
              : `We ranked ${count} opportunities for your profile. Open your dashboard to see the full eligibility receipts.`
            : "We checked the index against your profile. New opportunities are added daily — we’ll tell you when a door opens.";

        return await serviceCall<{ id: string; deduped: boolean }>(
          "/service/notifications/create",
          {
            userId,
            type: "match_drop_ready",
            title,
            body,
            href: "/dashboard#match-drop",
            // Stable dedupe key: one match-drop per user.
            dedupeKey: "match-drop:v1",
          },
        );
      },
    );

    if (!notification.deduped) {
      await step.sendEvent("dispatch-match-drop", {
        name: EVENT_NAMES.notificationRequested,
        data: {
          notificationId: notification.id as string,
          userId,
          type: "match_drop_ready" as const,
          title: "Match drop ready",
          body: "Your 24-hour match drop is ready.",
          href: "/dashboard#match-drop",
          dedupeKey: "match-drop:v1",
        },
      });
    }

    return {
      status: "match_drop_ready",
      userId,
      matchCount: matches.length,
      notificationId: notification.id,
      deduped: notification.deduped,
    };
  },
);
