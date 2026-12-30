import { ConvexError, v } from "convex/values";
import { isValidTime, isValidTimezone } from "../lib/notifications/timing";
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

    if (args.telegramChatId?.trim() || args.whatsappNumber?.trim()) {
      throw new ConvexError({
        code: "INVALID_INPUT",
        message: "Link messaging accounts through the verification flow.",
      });
    }
    if (args.telegramEnabled) {
      const linked = await ctx.db
        .query("notificationChannels")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .first();
      if (!linked) {
        throw new ConvexError({
          code: "INVALID_INPUT",
          message: "Link Telegram before turning it on.",
        });
      }
    }
    if (
      (args.timezone !== undefined && !isValidTimezone(args.timezone.trim())) ||
      (args.quietHoursStart?.trim() &&
        !isValidTime(args.quietHoursStart.trim())) ||
      (args.quietHoursEnd?.trim() && !isValidTime(args.quietHoursEnd.trim()))
    ) {
      throw new ConvexError({
        code: "INVALID_INPUT",
        message: "Choose a valid time zone and quiet hours.",
      });
    }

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
