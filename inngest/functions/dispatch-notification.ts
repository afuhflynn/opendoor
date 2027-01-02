import { inngest } from "@/inngest/client";
import { EVENT_NAMES } from "@/lib/contracts/events";
import {
  deadlineReminderEmailTemplate,
  matchDropEmailTemplate,
  sendEmail,
  sourceChangedEmailTemplate,
  welcomeEmailTemplate,
} from "@/lib/notifications/email";
import { sendPhotonMessage } from "@/lib/notifications/photon";
import { serviceCall } from "@/lib/research/serviceClient";

type Pending = {
  _id: string;
  userId: string;
  type: string;
  title: string;
};

type DispatchContext = {
  notification: {
    _id: string;
    userId: string;
    type: string;
    title: string;
    body: string;
    href?: string;
    metadata?: { extra?: string };
  };
  prefs: {
    emailEnabled?: boolean;
    inAppEnabled?: boolean;
    telegramEnabled?: boolean;
    telegramChatId?: string;
    whatsappEnabled?: boolean;
    whatsappNumber?: string;
  } | null;
  email: string | null;
} | null;

function buildEmail(ctx: NonNullable<DispatchContext>["notification"]) {
  const href = ctx.href;
  if (ctx.type === "match_drop_ready") {
    const m = ctx.title.match(/(\d+)/);
    const count = m ? Number(m[1]) : 0;
    return matchDropEmailTemplate({ count, href });
  }
  if (ctx.type === "deadline_soon") {
    const m = ctx.body.match(/closes in (\d+) day/);
    const daysLeft = ctx.body.includes("today") ? 0 : m ? Number(m[1]) : 1;
    const title = ctx.title
      .replace(/^Deadline in \d+ days?: /, "")
      .replace(/^Closes today: /, "");
    return deadlineReminderEmailTemplate({ title, daysLeft, href });
  }
  if (ctx.type === "source_changed") {
    const title = ctx.title.replace(/^Source updated: /, "");
    return sourceChangedEmailTemplate({
      title,
      changeSummary: ctx.body,
      href,
    });
  }
  if (ctx.type === "onboarding_followup" || ctx.type === "new_match") {
    return welcomeEmailTemplate(null);
  }
  const siteUrl = process.env.SITE_URL ?? "http://localhost:3000";
  const link = href ? `${siteUrl}${href}` : siteUrl;
  return {
    subject: ctx.title,
    html: `<!doctype html><html><body style="font-family:Georgia,serif;max-width:560px;margin:0 auto;padding:24px;color:#131715;background:#FBF9F4"><p style="font-size:12px;letter-spacing:0.18em;text-transform:uppercase;color:#5C625D;margin:0 0 16px">OpenDoor</p><h1 style="font-size:28px;line-height:1.2;margin:0 0 16px">${ctx.title}</h1><p style="font-size:16px;line-height:1.7;color:#5C625D;margin:0 0 24px">${ctx.body}</p><p style="margin:0 0 24px"><a href="${link}" style="display:inline-block;background:#C44B2B;color:#FFF8F2;padding:12px 18px;text-decoration:none;border-radius:6px">Open in OpenDoor</a></p><p style="font-size:13px;line-height:1.7;color:#5C625D;margin:0">You can change notification preferences in OpenDoor settings.</p></body></html>`,
    text: `${ctx.title}\n\n${ctx.body}\n\nOpen: ${link}`,
  };
}

function buildPhotonText(ctx: NonNullable<DispatchContext>["notification"]) {
  const siteUrl = process.env.SITE_URL ?? "http://localhost:3000";
  const link = ctx.href ? `${siteUrl}${ctx.href}` : siteUrl;
  return `${ctx.title}\n\n${ctx.body}\n\n${link}`;
}

async function dispatchOne(notificationId: string) {
  const context = await serviceCall<DispatchContext>(
    "/service/notifications/dispatch-context",
    { notificationId },
  );
  if (!context?.notification) {
    return {
      ok: false,
      email: "skipped",
      photon: "skipped",
      reason: "not_found" as const,
    };
  }

  // Email
  let emailStatus = "skipped";
  let emailReason: string | undefined;
  const emailEnabled = context.prefs?.emailEnabled ?? true;
  if (!emailEnabled) {
    emailReason = "preference_disabled";
  } else if (!context.email) {
    emailReason = "no_email";
  } else {
    const template = buildEmail(context.notification);
    const result = await sendEmail({ to: context.email, ...template });
    emailStatus = result.ok ? "sent" : result.skipped ? "skipped" : "failed";
    emailReason = result.ok ? undefined : result.reason;
  }
  await serviceCall("/service/notifications/mark-delivery", {
    notificationId,
    channel: "email",
    status: emailStatus,
    reason: emailReason,
  });

  // Photon (Telegram first, then WhatsApp)
  let photonStatus = "skipped";
  let photonReason: string | undefined;
  const telegramEnabled = context.prefs?.telegramEnabled ?? false;
  const whatsappEnabled = context.prefs?.whatsappEnabled ?? false;
  const telegramTo = context.prefs?.telegramChatId?.trim();
  const whatsappTo = context.prefs?.whatsappNumber?.trim();
  const text = buildPhotonText(context.notification);

  if (telegramEnabled && telegramTo) {
    const r = await sendPhotonMessage({
      channel: "telegram",
      to: telegramTo,
      text,
    });
    photonStatus = r.ok ? "sent" : r.skipped ? "skipped" : "failed";
    photonReason = r.ok ? undefined : r.reason;
  } else if (whatsappEnabled && whatsappTo) {
    const r = await sendPhotonMessage({
      channel: "whatsapp",
      to: whatsappTo,
      text,
    });
    photonStatus = r.ok ? "sent" : r.skipped ? "skipped" : "failed";
    photonReason = r.ok ? undefined : r.reason;
  } else {
    photonReason =
      telegramEnabled || whatsappEnabled ? "missing_recipient" : "not_enabled";
  }
  await serviceCall("/service/notifications/mark-delivery", {
    notificationId,
    channel: "photon",
    status: photonStatus,
    reason: photonReason,
  });

  return {
    ok: true,
    email: emailStatus,
    photon: photonStatus,
    reason: emailReason ?? photonReason,
  };
}

export const dispatchNotification = inngest.createFunction(
  {
    id: "dispatch-notification",
    retries: 2,
    triggers: [
      { event: EVENT_NAMES.notificationRequested },
      { cron: "*/15 * * * *" },
    ],
  },
  async ({ event, step }) => {
    const eventData = (event?.data ?? {}) as { notificationId?: string };
    if (
      event?.name === EVENT_NAMES.notificationRequested &&
      eventData.notificationId
    ) {
      const result = await step.run("dispatch-one", () =>
        dispatchOne(eventData.notificationId as string),
      );
      return {
        mode: "event" as const,
        notificationId: eventData.notificationId,
        ...result,
      };
    }

    const pending = await step.run("load-pending", () =>
      serviceCall<Pending[]>("/service/notifications/pending", { limit: 25 }),
    );

    let sent = 0;
    let skipped = 0;
    let failed = 0;
    for (const item of pending) {
      const result = await step.run(`dispatch:${item._id}`, () =>
        dispatchOne(item._id),
      );
      if (result.email === "sent" || result.photon === "sent") sent += 1;
      else if (result.email === "failed" || result.photon === "failed")
        failed += 1;
      else skipped += 1;
    }

    return {
      mode: "drain" as const,
      pending: pending.length,
      sent,
      skipped,
      failed,
    };
  },
);
