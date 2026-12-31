import { ConvexError, v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { internalMutation, mutation, query } from "./_generated/server";
import { getCurrentUserId, requireCurrentUserId } from "./lib/auth";
import { assertOwner } from "./lib/authz";
import {
  notificationDoc,
  notificationMetadata,
  notificationPreferencesDoc,
  notificationType,
} from "./validators";

export const listMine = query({
  args: {
    unreadOnly: v.optional(v.boolean()),
    limit: v.optional(v.number()),
  },
  returns: v.array(notificationDoc),
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return [];
    const limit = Math.min(Math.max(Math.trunc(args.limit ?? 50), 1), 100);
    const notifications = await ctx.db
      .query("notifications")
      .withIndex("by_user_created", (q) => q.eq("userId", userId))
      .order("desc")
      .take(200);
    const filtered = args.unreadOnly
      ? notifications.filter(
          (notification) => notification.readAt === undefined,
        )
      : notifications;
    return filtered.slice(0, limit);
  },
});

export const unreadCount = query({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return 0;
    const notifications = await ctx.db
      .query("notifications")
      .withIndex("by_user_created", (q) => q.eq("userId", userId))
      .order("desc")
      .take(500);
    return notifications.filter(
      (notification) => notification.readAt === undefined,
    ).length;
  },
});

export const markRead = mutation({
  args: { notificationId: v.id("notifications") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const notification = await ctx.db.get(args.notificationId);
    if (!notification) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Notification not found.",
      });
    }
    assertOwner(notification.userId, userId);
    if (notification.readAt === undefined) {
      await ctx.db.patch(notification._id, { readAt: Date.now() });
    }
    return null;
  },
});

export const markAllRead = mutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const userId = await requireCurrentUserId(ctx);
    const notifications = await ctx.db
      .query("notifications")
      .withIndex("by_user_created", (q) => q.eq("userId", userId))
      .order("desc")
      .take(500);
    const unread = notifications.filter(
      (notification) => notification.readAt === undefined,
    );
    const now = Date.now();
    for (const notification of unread) {
      await ctx.db.patch(notification._id, { readAt: now });
    }
    return unread.length;
  },
});

export const getPreferences = query({
  args: {},
  returns: v.union(notificationPreferencesDoc, v.null()),
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return null;
    const preferences = await ctx.db
      .query("notificationPreferences")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    return preferences ?? null;
  },
});

export const updatePreferences = mutation({
  args: {
    emailEnabled: v.optional(v.boolean()),
    inAppEnabled: v.optional(v.boolean()),
    telegramEnabled: v.optional(v.boolean()),
    telegramChatId: v.optional(v.string()),
    whatsappEnabled: v.optional(v.boolean()),
    whatsappNumber: v.optional(v.string()),
    deadlineLeadDays: v.optional(v.array(v.number())),
    quietHoursStart: v.optional(v.string()),
    quietHoursEnd: v.optional(v.string()),
    timezone: v.optional(v.string()),
  },
  returns: v.id("notificationPreferences"),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const existing = await ctx.db
      .query("notificationPreferences")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();

    const updates = {
      ...(args.emailEnabled !== undefined
        ? { emailEnabled: args.emailEnabled }
        : {}),
      ...(args.inAppEnabled !== undefined
        ? { inAppEnabled: args.inAppEnabled }
        : {}),
      ...(args.telegramEnabled !== undefined
        ? { telegramEnabled: args.telegramEnabled }
        : {}),
      ...(args.telegramChatId !== undefined
        ? { telegramChatId: args.telegramChatId.trim() || undefined }
        : {}),
      ...(args.whatsappEnabled !== undefined
        ? { whatsappEnabled: args.whatsappEnabled }
        : {}),
      ...(args.whatsappNumber !== undefined
        ? { whatsappNumber: args.whatsappNumber.trim() || undefined }
        : {}),
      ...(args.deadlineLeadDays !== undefined
        ? {
            deadlineLeadDays: args.deadlineLeadDays
              .map((day) => Math.trunc(day))
              .filter((day) => day >= 0 && day <= 30),
          }
        : {}),
      ...(args.quietHoursStart !== undefined
        ? { quietHoursStart: args.quietHoursStart.trim() || undefined }
        : {}),
      ...(args.quietHoursEnd !== undefined
        ? { quietHoursEnd: args.quietHoursEnd.trim() || undefined }
        : {}),
      ...(args.timezone !== undefined
        ? { timezone: args.timezone.trim() || "UTC" }
        : {}),
    };

    if (existing) {
      await ctx.db.patch(existing._id, updates);
      return existing._id;
    }

    return await ctx.db.insert("notificationPreferences", {
      userId,
      emailEnabled: args.emailEnabled ?? true,
      inAppEnabled: args.inAppEnabled ?? true,
      telegramEnabled: args.telegramEnabled ?? false,
      telegramChatId: args.telegramChatId?.trim() || undefined,
      whatsappEnabled: args.whatsappEnabled ?? false,
      whatsappNumber: args.whatsappNumber?.trim() || undefined,
      deadlineLeadDays: args.deadlineLeadDays ?? [7, 3, 1],
      quietHoursStart: args.quietHoursStart?.trim() || undefined,
      quietHoursEnd: args.quietHoursEnd?.trim() || undefined,
      timezone: args.timezone?.trim() || "UTC",
    });
  },
});

export const createInternal = internalMutation({
  args: {
    userId: v.string(),
    type: notificationType,
    title: v.string(),
    body: v.string(),
    href: v.optional(v.string()),
    metadata: v.optional(notificationMetadata),
  },
  returns: v.id("notifications"),
  handler: async (ctx, args) => {
    return await ctx.db.insert("notifications", {
      userId: args.userId,
      type: args.type,
      title: args.title,
      body: args.body,
      href: args.href,
      createdAt: Date.now(),
      metadata: args.metadata,
    });
  },
});

const DAY_MS = 86_400_000;
const DEFAULT_LEAD_DAYS = [7, 3, 1];

/**
 * Deterministic deadline-reminder generation for one user.
 * Tracks opportunities from saved rows + applications, picks the single
 * most-specific lead-day bucket (7 → 3 → 1), and dedupes per
 * opportunity+bucket via existing notifications.
 */
async function generateRemindersForUser(
  ctx: MutationCtx,
  userId: string,
  leadDays: number[],
  now: number,
): Promise<number> {
  const lead = [...leadDays].filter((d) => d > 0).sort((a, b) => a - b);
  if (lead.length === 0) return 0;

  const [savedRows, applicationRows, existing] = await Promise.all([
    ctx.db
      .query("savedOpportunities")
      .withIndex("by_user_saved", (q) => q.eq("userId", userId))
      .take(200),
    ctx.db
      .query("applications")
      .withIndex("by_user_updated", (q) => q.eq("userId", userId))
      .take(200),
    ctx.db
      .query("notifications")
      .withIndex("by_user_created", (q) => q.eq("userId", userId))
      .order("desc")
      .take(500),
  ]);

  const opportunityIds = new Set<Id<"opportunities">>();
  savedRows.forEach((row) => {
    opportunityIds.add(row.opportunityId);
  });
  applicationRows.forEach((row) => {
    opportunityIds.add(row.opportunityId);
  });

  const sentKeys = new Set(
    existing
      .filter((n) => n.type === "deadline_soon" && n.metadata?.opportunityId)
      .map(
        (n) => `${n.metadata?.opportunityId ?? ""}:${n.metadata?.extra ?? ""}`,
      ),
  );

  let created = 0;
  for (const opportunityId of opportunityIds) {
    const opportunity = await ctx.db.get(opportunityId);
    if (!opportunity || !("deadlineAt" in opportunity)) continue;
    const deadlineAt = (opportunity as { deadlineAt?: number }).deadlineAt;
    if (!deadlineAt) continue;

    const days = Math.ceil((deadlineAt - now) / DAY_MS);
    if (days < 0) continue;
    const bucket = lead.find((l) => days <= l);
    if (!bucket) continue;

    const dedupeKey = `${opportunityId}:lead:${bucket}`;
    if (sentKeys.has(dedupeKey)) continue;

    const title =
      days === 0
        ? `Closes today: ${(opportunity as { title: string }).title}`
        : `Deadline in ${days} day${days === 1 ? "" : "s"}: ${(opportunity as { title: string }).title}`;
    const org = (opportunity as { organization?: string }).organization;

    await ctx.db.insert("notifications", {
      userId,
      type: "deadline_soon",
      title,
      body: org
        ? `${org} · ${days === 0 ? "the deadline is today" : `closes in ${days} day${days === 1 ? "" : "s"}`}. Open the opportunity to finish your application.`
        : `This opportunity ${days === 0 ? "closes today" : `closes in ${days} day${days === 1 ? "" : "s"}`}.`,
      href: `/opportunities/${(opportunity as { slug: string }).slug}`,
      createdAt: now,
      metadata: {
        opportunityId,
        extra: `lead:${bucket}`,
      },
    });
    sentKeys.add(dedupeKey);
    created += 1;
  }
  return created;
}

/** One-time welcome notification after onboarding (deduped). */
export const createWelcome = mutation({
  args: {},
  returns: v.union(v.id("notifications"), v.null()),
  handler: async (ctx) => {
    const userId = await requireCurrentUserId(ctx);
    const existing = await ctx.db
      .query("notifications")
      .withIndex("by_user_created", (q) => q.eq("userId", userId))
      .order("desc")
      .take(100);
    if (existing.some((n) => n.type === "onboarding_followup")) return null;
    return await ctx.db.insert("notifications", {
      userId,
      type: "onboarding_followup",
      title: "Welcome to OpenDoor",
      body: "Your profile is ready. Your first match drop is scheduled for 24 hours — browse the index and save opportunities in the meantime.",
      href: "/opportunities",
      createdAt: Date.now(),
      metadata: { extra: "welcome:v1" },
    });
  },
});

/** Authed manual trigger (bell "check reminders" / demo). */
export const generateMyReminders = mutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const userId = await requireCurrentUserId(ctx);
    const prefs = await ctx.db
      .query("notificationPreferences")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    const leadDays = prefs?.deadlineLeadDays?.length
      ? prefs.deadlineLeadDays
      : DEFAULT_LEAD_DAYS;
    return await generateRemindersForUser(ctx, userId, leadDays, Date.now());
  },
});

/** Cron: deadline reminders for every profile. */
export const generateDeadlineReminders = internalMutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const now = Date.now();
    const profiles = await ctx.db.query("profiles").take(1000);
    let total = 0;
    for (const profile of profiles) {
      const prefs = await ctx.db
        .query("notificationPreferences")
        .withIndex("by_user", (q) => q.eq("userId", profile.userId))
        .unique();
      const leadDays = prefs?.deadlineLeadDays?.length
        ? prefs.deadlineLeadDays
        : DEFAULT_LEAD_DAYS;
      total += await generateRemindersForUser(
        ctx,
        profile.userId,
        leadDays,
        now,
      );
    }
    return total;
  },
});

/** Cron: deliver the 24h match-drop notification once it is due. */
export const generateMatchDrops = internalMutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const now = Date.now();
    const dueProfiles = await ctx.db
      .query("profiles")
      .filter((q) =>
        q.and(
          q.neq(q.field("onboardingCompletedAt"), undefined),
          q.lte(q.field("firstMatchDropAt"), now),
        ),
      )
      .take(1000);

    let created = 0;
    for (const profile of dueProfiles) {
      const existing = await ctx.db
        .query("notifications")
        .withIndex("by_user_created", (q) => q.eq("userId", profile.userId))
        .order("desc")
        .take(200);
      if (existing.some((n) => n.type === "match_drop_ready")) continue;

      const top = await ctx.db
        .query("eligibilityAssessments")
        .withIndex("by_user_score", (q) => q.eq("userId", profile.userId))
        .order("desc")
        .take(3);

      const count = top.length;
      const title =
        count > 0
          ? `Your match drop is ready — ${count} top ${count === 1 ? "opportunity" : "opportunities"}`
          : "Your match drop is ready";
      const body =
        count > 0
          ? "We assessed the index against your profile. Open your dashboard to see your top matches and eligibility receipts."
          : "We checked the index against your profile. New opportunities are added daily — open your dashboard to explore.";

      await ctx.db.insert("notifications", {
        userId: profile.userId,
        type: "match_drop_ready",
        title,
        body,
        href: "/dashboard#match-drop",
        createdAt: now,
        metadata: { extra: "drop:v1" },
      });
      created += 1;
    }
    return created;
  },
});
