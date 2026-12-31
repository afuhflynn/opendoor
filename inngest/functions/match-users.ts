import { inngest } from "@/inngest/client";
import { EVENT_NAMES } from "@/lib/contracts/events";
import { serviceCall } from "@/lib/research/serviceClient";

/**
 * Recompute deterministic eligibility + relevance matches.
 * - profile.updated: recompute all published opportunities for that user
 * - opportunity.published: recompute that opportunity for all onboarded users
 */
export const matchUsers = inngest.createFunction(
  {
    id: "match-users",
    retries: 2,
    triggers: [
      { event: EVENT_NAMES.profileUpdated },
      { event: EVENT_NAMES.opportunityPublished },
    ],
  },
  async ({ event, step }) => {
    if (event.name === EVENT_NAMES.profileUpdated) {
      const userId = (event.data as { userId?: string }).userId;
      if (!userId) return { skipped: true, reason: "no_user" };
      const result = await step.run("recompute-for-user", () =>
        serviceCall<{ assessed: number }>("/service/matches/recompute-user", {
          userId,
        }),
      );
      return { mode: "user", userId, ...result };
    }

    if (event.name === EVENT_NAMES.opportunityPublished) {
      const opportunityId = (event.data as { opportunityId?: string })
        .opportunityId;
      if (!opportunityId) return { skipped: true, reason: "no_opportunity" };
      const result = await step.run("recompute-for-opportunity", () =>
        serviceCall<{ assessed: number }>(
          "/service/matches/recompute-opportunity",
          { opportunityId },
        ),
      );
      return { mode: "opportunity", opportunityId, ...result };
    }

    return { skipped: true, reason: "unknown_event" };
  },
);
