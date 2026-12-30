import { NonRetriableError } from "inngest";
import { inngest } from "@/inngest/client";
import { notificationEvents, p6Call } from "@/inngest/p6-client";
import { retrieveMemoryContext } from "@/lib/memory/supermemory";

type DropState = { firstMatchDropAt: number; delivered: boolean } | null;
type DropResult = {
  state: "created" | "duplicate" | "missing" | "early";
  deliveryId?: string | null;
  firstMatchDropAt?: number;
};

export async function deliverMatchDrop(userId: string) {
  const state = await p6Call<DropState>("matchDropState", { userId });
  if (!state) return { state: "missing" } as DropResult;
  if (state.delivered) return { state: "duplicate" } as DropResult;
  if (Date.now() < state.firstMatchDropAt) {
    return {
      state: "early",
      firstMatchDropAt: state.firstMatchDropAt,
    } as DropResult;
  }
  const memory = await retrieveMemoryContext(userId);
  return await p6Call<DropResult>("createMatchDrop", {
    userId,
    memory: memory.context,
  });
}

export const onboardingFollowup = inngest.createFunction(
  {
    id: "onboarding-followup",
    triggers: { event: "opendoor/onboarding.completed" },
    retries: 3,
  },
  async ({ event, step }) => {
    const userId = (event.data as { userId?: unknown }).userId;
    if (typeof userId !== "string" || !userId) {
      throw new NonRetriableError("Invalid onboarding completion event.");
    }
    const state = await step.run("load-match-drop-schedule", () =>
      p6Call<DropState>("matchDropState", { userId }),
    );
    if (!state) return { status: "missing" };
    if (state.delivered) return { status: "duplicate" };

    // The canonical time is always 24 hours after onboarding.
    await step.sleepUntil(
      "wait-for-match-drop",
      new Date(state.firstMatchDropAt),
    );
    let result: DropResult = await step.run("create-match-drop", () =>
      deliverMatchDrop(userId),
    );
    if (result.state === "early" && result.firstMatchDropAt) {
      await step.sleepUntil(
        "wait-for-remaining-time",
        new Date(result.firstMatchDropAt),
      );
      result = await step.run("create-match-drop-after-wait", () =>
        deliverMatchDrop(userId),
      );
    }
    if (result.deliveryId) {
      await step.sendEvent(
        "dispatch-match-drop",
        notificationEvents([result.deliveryId]),
      );
    }
    return { status: result.state };
  },
);

/** Recovers drops when the original onboarding event could not be sent. */
export const matchDropRecovery = inngest.createFunction(
  {
    id: "match-drop-recovery",
    retries: 2,
    triggers: { cron: "15 * * * *" },
    concurrency: { limit: 1 },
  },
  async ({ step }) => {
    let cursor: string | null = null;
    let created = 0;
    for (let page = 0; page < 500; page++) {
      const currentCursor: string | null = cursor;
      const result: { users: string[]; cursor: string; isDone: boolean } =
        await step.run(`find-due-match-drops-${page}`, () =>
          p6Call<{ users: string[]; cursor: string; isDone: boolean }>(
            "dueMatchDrops",
            {
              paginationOpts: { numItems: 50, cursor: currentCursor },
            },
          ),
        );
      for (let i = 0; i < result.users.length; i++) {
        const userId = result.users[i];
        const drop: DropResult = await step.run(
          `recover-match-drop-${page}-${i}`,
          () => deliverMatchDrop(userId),
        );
        if (drop.deliveryId) {
          created++;
          await step.sendEvent(
            `dispatch-recovered-drop-${page}-${i}`,
            notificationEvents([drop.deliveryId]),
          );
        }
      }
      if (result.isDone) break;
      cursor = result.cursor;
    }
    return { created };
  },
);
