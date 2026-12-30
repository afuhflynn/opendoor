import { inngest } from "@/inngest/client";
import { notificationEvents, p6Call } from "@/inngest/p6-client";

export const deadlineReminders = inngest.createFunction(
  {
    id: "deadline-reminders",
    retries: 3,
    triggers: [{ cron: "0 * * * *" }, { event: "opendoor/deadlines.check" }],
    concurrency: { limit: 1 },
  },
  async ({ step }) => {
    let cursor: string | null = null;
    let total = 0;
    for (let page = 0; page < 500; page++) {
      const currentCursor: string | null = cursor;
      const result: {
        deliveryIds: string[];
        cursor: string;
        isDone: boolean;
      } = await step.run(`scan-deadlines-${page}`, () =>
        p6Call<{ deliveryIds: string[]; cursor: string; isDone: boolean }>(
          "scanDeadlines",
          {
            paginationOpts: { numItems: 20, cursor: currentCursor },
          },
        ),
      );
      if (result.deliveryIds.length > 0) {
        await step.sendEvent(
          `dispatch-deadlines-${page}`,
          notificationEvents(result.deliveryIds),
        );
      }
      total += result.deliveryIds.length;
      if (result.isDone) break;
      cursor = result.cursor;
    }
    return { reminders: total };
  },
);
