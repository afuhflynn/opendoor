import { inngest } from "@/inngest/client";

export const onboardingFollowup = inngest.createFunction(
  {
    id: "onboarding-followup",
    triggers: { event: "opendoor/onboarding.completed" },
    retries: 2,
  },
  async ({ event, step }) => {
    const data = event.data as {
      userId?: string;
      firstMatchDropAt?: number;
      completedAt?: number;
    };
    const userId = data.userId ?? "unknown";
    const firstMatchDropAt =
      data.firstMatchDropAt ?? Date.now() + 24 * 60 * 60 * 1000;
    const delayMs =
      process.env.NODE_ENV === "production"
        ? Math.max(0, firstMatchDropAt - Date.now())
        : 30_000;

    await step.sleep("wait-for-match-drop", delayMs);

    await step.run("record-match-drop-ready", async () => {
      // P6 will: recompute top matches, create in-app notification,
      // and dispatch email/Photon based on preferences.
      console.log("[onboarding-followup] match drop ready", {
        userId,
        firstMatchDropAt,
      });
      return { ok: true, userId, firstMatchDropAt };
    });

    return { status: "match_drop_ready" };
  },
);
