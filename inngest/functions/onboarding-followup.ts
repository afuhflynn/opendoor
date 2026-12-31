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

    await step.run("create-match-drop-notification", async () => {
      const top = matches[0];
      const title =
        matches.length > 0
          ? `Your first ${matches.length} doors are ready`
          : "Your match drop is ready";
      const body =
        matches.length > 0
          ? top
            ? `Top pick: ${top.title} (${top.organization}). We ranked ${matches.length} opportunities for your profile.`
            : `We ranked ${matches.length} opportunities for your profile.`
          : "We’re still finding doors that fit your profile. Check your dashboard — new matches land as we discover them.";

      return await serviceCall("/service/notifications/create", {
        userId,
        type: "new_match",
        title,
        body,
        href: "/dashboard",
        // Dedupe per user + drop day so retries don't spam.
        dedupeKey: `match-drop:${new Date(firstMatchDropAt).toISOString().slice(0, 10)}`,
      });
    });

    return {
      status: "match_drop_ready",
      userId,
      matchCount: matches.length,
    };
  },
);
