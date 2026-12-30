import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import { applyMemoryToRelevance } from "../lib/memory/ranking";
import {
  dueDeadlineReminder,
  effectiveDeadline,
  isQuietTime,
  nextAllowedTime,
  safeInternalHref,
} from "../lib/notifications/timing";
import { components } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import {
  internalMutation,
  internalQuery,
  type QueryCtx,
} from "./_generated/server";
import { buildAssessment } from "./lib/assessments";
import {
  DAY_MS,
  enqueueNotification,
  isDeletedUser,
  opportunityRecipients,
  preferencesFor,
} from "./lib/notify";
import { deliveryStatus } from "./schema";
import { notificationMetadata, notificationType } from "./validators";

function strip<T extends Record<string, unknown>>(value: T) {
  return Object.fromEntries(
    Object.entries(value).filter(([, item]) => item !== undefined),
  ) as T;
}

export const enqueue = internalMutation({
  args: {
    userId: v.string(),
    key: v.string(),
    type: notificationType,
    title: v.string(),
    body: v.string(),
    href: v.optional(v.string()),
    metadata: v.optional(notificationMetadata),
    channels: v.optional(
      v.array(
        v.union(v.literal("in_app"), v.literal("email"), v.literal("telegram")),
      ),
    ),
  },
  handler: async (ctx, args) => {
    const result = await enqueueNotification(ctx, {
      ...strip(args),
      href: safeInternalHref(args.href),
    });
    return result;
  },
});

async function suppressReason(
  ctx: QueryCtx,
  delivery: Doc<"notificationDeliveries">,
  now: number,
) {
  const opportunityId = delivery.metadata?.opportunityId;
  if (
    opportunityId &&
    (delivery.type === "deadline_soon" || delivery.type === "source_changed")
  ) {
    const opportunity = await ctx.db.get(opportunityId);
    if (!opportunity || opportunity.status === "archived") {
      return "opportunity_unavailable";
    }
    const recipients = await opportunityRecipients(
      ctx,
      opportunityId,
      delivery.type === "deadline_soon" ? "deadline" : "watch",
    );
    if (!recipients.has(delivery.userId)) return "no_longer_tracking";
    if (delivery.type === "deadline_soon") {
      const prefs = await preferencesFor(ctx, delivery.userId);
      if (
        opportunity.status !== "published" ||
        opportunity.deadlineAt === undefined ||
        now >= effectiveDeadline(opportunity.deadlineAt, prefs.timezone)
      ) {
        return "deadline_passed";
      }
      if (
        delivery.metadata?.extra &&
        delivery.metadata.extra !== String(opportunity.deadlineAt)
      ) {
        return "deadline_changed";
      }
    }
  }
  return null;
}

export const recordInbox = internalMutation({
  args: { deliveryId: v.id("notificationDeliveries") },
  handler: async (ctx, args) => {
    const delivery = await ctx.db.get(args.deliveryId);
    if (!delivery) return { done: true as const };
    const now = Date.now();
    if (delivery.status !== "pending") return { done: true as const };
    if (await isDeletedUser(ctx, delivery.userId)) {
      await ctx.db.delete(delivery._id);
      return { done: true as const };
    }
    const suppressed = await suppressReason(ctx, delivery, now);
    if (suppressed) {
      await ctx.db.patch(delivery._id, {
        status: "completed",
        emailStatus:
          delivery.emailStatus === "pending" ? "skipped" : delivery.emailStatus,
        telegramStatus:
          delivery.telegramStatus === "pending"
            ? "skipped"
            : delivery.telegramStatus,
        updatedAt: now,
      });
      return { done: true as const };
    }
    if (!delivery.recordedAt) {
      const prefs = await preferencesFor(ctx, delivery.userId);
      const allowed =
        !delivery.channels || delivery.channels.includes("in_app");
      let notificationId = delivery.notificationId;
      if (prefs.inAppEnabled && allowed) {
        notificationId = await ctx.db.insert("notifications", {
          userId: delivery.userId,
          type: delivery.type,
          title: delivery.title,
          body: delivery.body,
          href: delivery.href,
          createdAt: now,
          ...(delivery.metadata ? { metadata: delivery.metadata } : {}),
        });
      }
      await ctx.db.patch(delivery._id, {
        recordedAt: now,
        ...(notificationId ? { notificationId } : {}),
        updatedAt: now,
      });
    }
    return { done: false as const };
  },
});

export const prepareChannel = internalMutation({
  args: {
    deliveryId: v.id("notificationDeliveries"),
    channel: v.union(v.literal("email"), v.literal("telegram")),
  },
  handler: async (ctx, args) => {
    const delivery = await ctx.db.get(args.deliveryId);
    if (!delivery || delivery.status !== "pending")
      return { state: "done" as const };
    const now = Date.now();
    const field = args.channel === "email" ? "emailStatus" : "telegramStatus";
    if (delivery[field] !== "pending") return { state: "done" as const };
    const skip = async (reason: string) => {
      await ctx.db.patch(delivery._id, { [field]: "skipped", updatedAt: now });
      return { state: "skipped" as const, reason };
    };
    if (await isDeletedUser(ctx, delivery.userId)) {
      await ctx.db.delete(delivery._id);
      return { state: "done" as const };
    }
    const suppressed = await suppressReason(ctx, delivery, now);
    if (suppressed) return await skip(suppressed);
    const prefs = await preferencesFor(ctx, delivery.userId);
    if (delivery.channels && !delivery.channels.includes(args.channel)) {
      return await skip("channel_not_requested");
    }
    if (
      delivery.type === "new_match" &&
      !delivery.channels?.includes(args.channel)
    ) {
      return await skip("in_app_only");
    }
    if (prefs.unsubscribedAt) return await skip("unsubscribed");

    let email: string | undefined;
    let telegram: { spaceId: string; senderId: string } | undefined;
    if (args.channel === "email") {
      if (!prefs.emailEnabled) return await skip("disabled");
      const user = await ctx.runQuery(components.betterAuth.adapter.findOne, {
        model: "user",
        where: [{ field: "_id", value: delivery.userId }],
      });
      if (!user || !user.emailVerified || typeof user.email !== "string") {
        return await skip("no_verified_email");
      }
      email = user.email;
    } else {
      if (!prefs.telegramEnabled) return await skip("disabled");
      const channel = await ctx.db
        .query("notificationChannels")
        .withIndex("by_user", (q) => q.eq("userId", delivery.userId))
        .first();
      if (!channel) return await skip("not_linked");
      telegram = { spaceId: channel.spaceId, senderId: channel.senderId };
    }
    if (isQuietTime(now, prefs)) {
      const until = nextAllowedTime(now, prefs);
      await ctx.db.patch(delivery._id, {
        nextAttemptAt: until,
        updatedAt: now,
      });
      return { state: "deferred" as const, until };
    }
    return {
      state: "send" as const,
      deliveryId: delivery._id,
      type: delivery.type,
      title: delivery.title,
      body: delivery.body,
      href: delivery.href ?? "/dashboard",
      items: delivery.items ?? [],
      ...(email ? { email } : {}),
      ...(telegram ? { telegram } : {}),
    };
  },
});

export const markChannel = internalMutation({
  args: {
    deliveryId: v.id("notificationDeliveries"),
    channel: v.union(v.literal("email"), v.literal("telegram")),
    status: deliveryStatus,
  },
  handler: async (ctx, args) => {
    const delivery = await ctx.db.get(args.deliveryId);
    if (!delivery) return null;
    await ctx.db.patch(delivery._id, {
      [args.channel === "email" ? "emailStatus" : "telegramStatus"]:
        args.status,
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const finish = internalMutation({
  args: {
    deliveryId: v.id("notificationDeliveries"),
    retry: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const delivery = await ctx.db.get(args.deliveryId);
    if (!delivery || delivery.status !== "pending") return null;
    const now = Date.now();
    if (
      delivery.emailStatus !== "pending" &&
      delivery.telegramStatus !== "pending"
    ) {
      const failed =
        delivery.emailStatus === "failed" ||
        delivery.telegramStatus === "failed";
      await ctx.db.patch(delivery._id, {
        status: failed ? "failed" : "completed",
        updatedAt: now,
      });
      return { status: failed ? "failed" : "completed" };
    }
    if (args.retry) {
      const attempts = delivery.attempts + 1;
      if (attempts >= 5) {
        await ctx.db.patch(delivery._id, {
          status: "failed",
          attempts,
          emailStatus:
            delivery.emailStatus === "pending"
              ? "failed"
              : delivery.emailStatus,
          telegramStatus:
            delivery.telegramStatus === "pending"
              ? "failed"
              : delivery.telegramStatus,
          updatedAt: now,
        });
        return { status: "failed" };
      }
      await ctx.db.patch(delivery._id, {
        attempts,
        nextAttemptAt: now + Math.min(60, 5 * 2 ** (attempts - 1)) * 60_000,
        updatedAt: now,
      });
    }
    return { status: "pending" };
  },
});

export const claimPending = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const rows = await ctx.db
      .query("notificationDeliveries")
      .withIndex("by_status_next", (q) =>
        q.eq("status", "pending").lte("nextAttemptAt", now),
      )
      .take(100);
    for (const row of rows) {
      await ctx.db.patch(row._id, { nextAttemptAt: now + 10 * 60_000 });
    }
    return rows.map((row) => row._id);
  },
});

export const scanDeadlines = internalMutation({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const now = Date.now();
    const page = await ctx.db
      .query("opportunities")
      .withIndex("by_deadline", (q) =>
        q
          .gte("deadlineAt", now - 2 * DAY_MS)
          .lte("deadlineAt", now + 32 * DAY_MS),
      )
      .paginate(args.paginationOpts);
    const deliveryIds: string[] = [];
    for (const opportunity of page.page) {
      if (
        opportunity.status !== "published" ||
        opportunity.deadlineAt === undefined
      ) {
        continue;
      }
      const deadline = opportunity.deadlineAt;
      const recipients = await opportunityRecipients(
        ctx,
        opportunity._id,
        "deadline",
      );
      for (const [userId, info] of Array.from(recipients.entries())) {
        const prefs = await preferencesFor(ctx, userId);
        const due = dueDeadlineReminder(
          deadline,
          prefs.deadlineLeadDays,
          now,
          prefs,
        );
        if (!due) continue;
        const when =
          due.calendarDays === 0
            ? "today"
            : due.calendarDays === 1
              ? "tomorrow"
              : `in ${due.calendarDays} days`;
        const date = new Intl.DateTimeFormat("en-GB", {
          timeZone: deadline % DAY_MS === 0 ? "UTC" : prefs.timezone,
          day: "numeric",
          month: "long",
          year: "numeric",
          ...(deadline % DAY_MS === 0
            ? {}
            : { hour: "2-digit", minute: "2-digit" }),
        }).format(new Date(deadline));
        const result = await enqueueNotification(ctx, {
          userId,
          key: `deadline:${opportunity._id}:${deadline}:${due.leadDay}`,
          type: "deadline_soon",
          title: `${opportunity.title} closes ${when}`,
          body:
            "The application deadline for " +
            opportunity.title +
            " is " +
            date +
            (deadline % DAY_MS === 0 ? "" : ` (${prefs.timezone})`) +
            ".",
          href: `/watch#${opportunity._id}`,
          metadata: {
            opportunityId: opportunity._id,
            ...info,
            extra: String(deadline),
          },
        });
        if (result.created && result.deliveryId) {
          deliveryIds.push(result.deliveryId);
        }
      }
    }
    return {
      deliveryIds,
      cursor: page.continueCursor,
      isDone: page.isDone,
    };
  },
});

export const matchDropState = internalQuery({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    if (await isDeletedUser(ctx, args.userId)) return null;
    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .unique();
    if (!profile?.onboardingCompletedAt || !profile.firstMatchDropAt)
      return null;
    const drop = await ctx.db
      .query("matchDrops")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .first();
    return {
      firstMatchDropAt: profile.firstMatchDropAt,
      delivered: Boolean(drop),
    };
  },
});

export const createMatchDrop = internalMutation({
  args: {
    userId: v.string(),
    memory: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    if (await isDeletedUser(ctx, args.userId))
      return { state: "missing" as const };
    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .unique();
    if (!profile?.onboardingCompletedAt || !profile.firstMatchDropAt) {
      return { state: "missing" as const };
    }
    const now = Date.now();
    if (now < profile.firstMatchDropAt) {
      return {
        state: "early" as const,
        firstMatchDropAt: profile.firstMatchDropAt,
      };
    }
    const existing = await ctx.db
      .query("matchDrops")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .first();
    if (existing) return { state: "duplicate" as const };

    const published = await ctx.db
      .query("opportunities")
      .withIndex("by_status", (q) => q.eq("status", "published"))
      .take(200);
    const prefs = await preferencesFor(ctx, args.userId);
    const matches: Doc<"matchDrops">["matches"] = [];
    for (const opportunity of published) {
      const assessment = buildAssessment(profile, opportunity, now);
      const relevance = applyMemoryToRelevance(
        assessment.relevanceScore,
        assessment.relevanceReasons,
        opportunity,
        (args.memory ?? []).slice(0, 5).map((m) => m.slice(0, 1500)),
      );
      const data = {
        ...assessment,
        relevanceScore: relevance.score,
        relevanceReasons: relevance.reasons,
      };
      const previous = await ctx.db
        .query("eligibilityAssessments")
        .withIndex("by_user_opportunity", (q) =>
          q.eq("userId", args.userId).eq("opportunityId", opportunity._id),
        )
        .unique();
      if (previous) await ctx.db.patch(previous._id, data);
      else {
        await ctx.db.insert("eligibilityAssessments", {
          userId: args.userId,
          opportunityId: opportunity._id,
          ...data,
        });
      }
      if (assessment.status === "not_eligible") continue;
      if (
        opportunity.deadlineAt !== undefined &&
        now >= effectiveDeadline(opportunity.deadlineAt, prefs.timezone)
      ) {
        continue;
      }
      matches.push({
        opportunityId: opportunity._id,
        slug: opportunity.slug,
        title: opportunity.title,
        organization: opportunity.organization,
        ...(opportunity.deadlineAt !== undefined
          ? { deadlineAt: opportunity.deadlineAt }
          : {}),
        score: relevance.score,
        reasons: relevance.reasons.slice(0, 3),
      });
    }
    matches.sort(
      (a, b) =>
        b.score - a.score ||
        (a.deadlineAt ?? Number.MAX_SAFE_INTEGER) -
          (b.deadlineAt ?? Number.MAX_SAFE_INTEGER),
    );
    const top = matches.slice(0, 3);
    await ctx.db.insert("matchDrops", {
      userId: args.userId,
      onboardingCompletedAt: profile.onboardingCompletedAt,
      deliveredAt: now,
      checked: published.length,
      matches: top,
    });
    const closing = top.filter(
      (m) => m.deadlineAt !== undefined && m.deadlineAt - now <= 10 * DAY_MS,
    ).length;
    const body =
      top.length === 0
        ? "We checked " +
          published.length +
          " opportunities; nothing fits yet. New ones are discovered daily — we'll tell you when one matches."
        : "Your 24-hour match drop is ready: " +
          top.length +
          (top.length === 1 ? " opportunity fits" : " opportunities fit") +
          " your profile." +
          (closing > 0
            ? " " +
              closing +
              (closing === 1 ? " closes" : " close") +
              " in the next 10 days."
            : "");
    const result = await enqueueNotification(ctx, {
      userId: args.userId,
      key: `match-drop:${profile.onboardingCompletedAt}`,
      type: "match_drop_ready",
      title:
        top.length > 0
          ? "Your 24-hour match drop is ready"
          : "Your 24-hour opportunity check",
      body,
      href: "/dashboard#match-drop",
      items: top.map((m) => ({
        title: m.title,
        detail: m.organization + (m.reasons[0] ? ` — ${m.reasons[0]}` : ""),
        href: "/dashboard#match-drop",
      })),
    });
    return { state: "created" as const, deliveryId: result.deliveryId };
  },
});

export const dueMatchDrops = internalMutation({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const page = await ctx.db.query("profiles").paginate(args.paginationOpts);
    const now = Date.now();
    const users: string[] = [];
    for (const profile of page.page) {
      if (
        !profile.onboardingCompletedAt ||
        !profile.firstMatchDropAt ||
        profile.firstMatchDropAt > now
      ) {
        continue;
      }
      const drop = await ctx.db
        .query("matchDrops")
        .withIndex("by_user", (q) => q.eq("userId", profile.userId))
        .first();
      if (!drop && !(await isDeletedUser(ctx, profile.userId))) {
        users.push(profile.userId);
      }
    }
    return { users, cursor: page.continueCursor, isDone: page.isDone };
  },
});
