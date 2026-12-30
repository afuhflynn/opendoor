import { NonRetriableError } from "inngest";
import { z } from "zod";
import { inngest } from "@/inngest/client";
import {
  NOTIFICATION_EVENT,
  notificationEvents,
  p6Call,
} from "@/inngest/p6-client";
import { type DeliveryResult, sendEmail } from "@/lib/notifications/email";
import { telegramChannel } from "@/lib/notifications/photon";
import {
  absoluteUrl,
  deadlineReminderEmail,
  generalNotificationEmail,
  matchDropEmail,
  sourceChangedEmail,
} from "@/lib/notifications/templates";
import { FIELD_LABELS } from "@/lib/research/diff";

const schema = z.union([
  z.object({ deliveryId: z.string().min(1) }),
  z.object({
    userId: z.string().min(1),
    type: z.enum([
      "deadline_soon",
      "source_changed",
      "new_match",
      "match_drop_ready",
      "onboarding_followup",
      "system",
    ]),
    title: z.string().min(1).max(240),
    body: z.string().max(2000),
    href: z.string().max(1000).optional(),
    key: z.string().min(1).max(300).optional(),
    channels: z.array(z.enum(["in_app", "email", "telegram"])).optional(),
    metadata: z
      .object({
        opportunityId: z.string().optional(),
        applicationId: z.string().optional(),
        ingestionJobId: z.string().optional(),
        extra: z.string().optional(),
      })
      .optional(),
  }),
]);

type Prepared =
  | { state: "done" | "skipped" }
  | { state: "deferred"; until: number }
  | {
      state: "send";
      deliveryId: string;
      type: string;
      title: string;
      body: string;
      href: string;
      items: { title: string; detail: string; href?: string }[];
      email?: string;
      telegram?: { spaceId: string; senderId: string };
    };

export async function deliverChannel(
  deliveryId: string,
  channel: "email" | "telegram",
): Promise<{ deferredUntil?: number; retry: boolean }> {
  const prepared = await p6Call<Prepared>("prepareChannel", {
    deliveryId,
    channel,
  });
  if (prepared.state === "deferred") {
    return { deferredUntil: prepared.until, retry: false };
  }
  if (prepared.state !== "send") return { retry: false };

  let result: DeliveryResult;
  try {
    if (channel === "email" && prepared.email) {
      const content = {
        title: prepared.title,
        body: prepared.body,
        href: prepared.href,
        items: prepared.items.map((item) => ({
          ...item,
          title:
            prepared.type === "source_changed"
              ? (FIELD_LABELS[item.title] ?? item.title)
              : item.title,
        })),
      };
      const template =
        prepared.type === "deadline_soon"
          ? deadlineReminderEmail(content)
          : prepared.type === "match_drop_ready"
            ? matchDropEmail(content)
            : prepared.type === "source_changed"
              ? sourceChangedEmail(content)
              : generalNotificationEmail(content);
      result = await sendEmail(
        { to: prepared.email, ...template },
        { idempotencyKey: `delivery-${deliveryId}-email` },
      );
    } else if (channel === "telegram" && prepared.telegram) {
      result = await telegramChannel.send(
        prepared.telegram,
        prepared.title +
          "\n\n" +
          prepared.body +
          "\n\n" +
          absoluteUrl(prepared.href),
        { idempotencyKey: `delivery-${deliveryId}-telegram` },
      );
    } else {
      result = { status: "skipped" as const, reason: "no_destination" };
    }
  } catch {
    result = {
      status: "failed" as const,
      reason: "invalid_notification",
      retryable: false,
    };
  }
  const retry = result.status === "failed" && result.retryable;
  await p6Call("markChannel", {
    deliveryId,
    channel,
    status: retry ? "pending" : result.status,
  });
  return { retry };
}

export const dispatchNotification = inngest.createFunction(
  {
    id: "dispatch-notification",
    retries: 3,
    triggers: { event: NOTIFICATION_EVENT },
    concurrency: { limit: 10 },
  },
  async ({ event, step }) => {
    const parsed = schema.safeParse(event.data);
    if (!parsed.success) {
      throw new NonRetriableError("Invalid notification request.");
    }
    const input = parsed.data;
    const deliveryId =
      "deliveryId" in input
        ? input.deliveryId
        : await step.run("enqueue-notification", async () => {
            const result = await p6Call<{
              deliveryId: string | null;
            }>("enqueue", {
              ...input,
              key: input.key ?? `event:${event.id ?? crypto.randomUUID()}`,
            });
            return result.deliveryId;
          });
    if (!deliveryId) return { status: "missing" };

    // Serialize duplicate dispatches for the same delivery cannot use data
    // created inside this function; provider idempotency keys cover retries.
    const inbox = await step.run("record-in-app", () =>
      p6Call<{ done: boolean }>("recordInbox", { deliveryId }),
    );
    if (inbox.done) return { status: "done" };

    for (let cycle = 0; cycle < 4; cycle++) {
      const email = await step.run(`send-email-${cycle}`, () =>
        deliverChannel(deliveryId, "email"),
      );
      const telegram = await step.run(`send-telegram-${cycle}`, () =>
        deliverChannel(deliveryId, "telegram"),
      );
      const retry = email.retry || telegram.retry;
      await step.run(`finish-${cycle}`, async () => {
        return await p6Call<{ status: string } | null>("finish", {
          deliveryId,
          retry,
        });
      });
      if (retry) {
        return { status: "retry_scheduled" };
      }
      const until = email.deferredUntil ?? telegram.deferredUntil;
      if (!until) return { status: "completed" };
      await step.sleepUntil(`quiet-hours-${cycle}`, new Date(until));
    }
    return { status: "deferred" };
  },
);

export const notificationRecovery = inngest.createFunction(
  {
    id: "notification-recovery",
    retries: 2,
    triggers: { cron: "*/5 * * * *" },
    concurrency: { limit: 1 },
  },
  async ({ step }) => {
    const count = await step.run("recover-pending-notifications", async () => {
      const ids = await p6Call<string[]>("claimPending");
      if (ids.length) await inngest.send(notificationEvents(ids));
      return ids.length;
    });
    return { count };
  },
);
