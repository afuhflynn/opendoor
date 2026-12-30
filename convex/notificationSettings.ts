import { v } from "convex/values";
import { isPhotonConfigured, sha256 } from "../lib/notifications/photon";
import { isValidTime, isValidTimezone } from "../lib/notifications/timing";
import type { MutationCtx } from "./_generated/server";
import { internalMutation, mutation, query } from "./_generated/server";
import { getCurrentUserId, requireCurrentUserId } from "./lib/auth";
import {
  fail,
  HOUR_MS,
  isDeletedUser,
  limitAction,
  preferencesFor,
} from "./lib/notify";

export async function patchPreferences(
  ctx: MutationCtx,
  userId: string,
  patch: {
    emailEnabled?: boolean;
    inAppEnabled?: boolean;
    telegramEnabled?: boolean;
    telegramChatId?: string;
    deadlineLeadDays?: number[];
    quietHoursStart?: string | undefined;
    quietHoursEnd?: string | undefined;
    timezone?: string;
    unsubscribedAt?: number | undefined;
  },
) {
  const existing = await ctx.db
    .query("notificationPreferences")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
  if (existing) {
    await ctx.db.patch(existing._id, patch);
    return existing._id;
  }
  return await ctx.db.insert("notificationPreferences", {
    userId,
    emailEnabled: true,
    inAppEnabled: true,
    telegramEnabled: false,
    whatsappEnabled: false,
    deadlineLeadDays: [7, 3, 1],
    timezone: "UTC",
    ...patch,
  });
}

export const get = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return null;
    const prefs = await preferencesFor(ctx, userId);
    const channel = await ctx.db
      .query("notificationChannels")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    const link = await ctx.db
      .query("channelLinkCodes")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    const memory = await ctx.db
      .query("userMemory")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    return {
      preferences: {
        emailEnabled: prefs.emailEnabled && !prefs.unsubscribedAt,
        inAppEnabled: prefs.inAppEnabled,
        telegramEnabled: prefs.telegramEnabled && Boolean(channel),
        deadlineLeadDays: prefs.deadlineLeadDays,
        quietHoursStart: prefs.quietHoursStart ?? "",
        quietHoursEnd: prefs.quietHoursEnd ?? "",
        timezone: prefs.timezone,
      },
      telegram: channel
        ? { handle: channel.handle ?? null, linkedAt: channel.linkedAt }
        : null,
      pendingLinkExpiresAt: link?.expiresAt ?? null,
      telegramAvailable: isPhotonConfigured(),
      botUsername: (process.env.PHOTON_TELEGRAM_BOT_USERNAME ?? "").replace(
        /^@/,
        "",
      ),
      memoryStatus: memory?.status ?? null,
    };
  },
});

export const save = mutation({
  args: {
    emailEnabled: v.boolean(),
    inAppEnabled: v.boolean(),
    telegramEnabled: v.boolean(),
    deadlineLeadDays: v.array(v.number()),
    quietHoursStart: v.string(),
    quietHoursEnd: v.string(),
    timezone: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    if (await isDeletedUser(ctx, userId))
      fail("NOT_AUTHENTICATED", "Account deleted.");
    const timezone = args.timezone.trim();
    if (!isValidTimezone(timezone)) {
      fail("INVALID_INPUT", "Choose a valid time zone.");
    }
    if (
      args.deadlineLeadDays.length > 10 ||
      args.deadlineLeadDays.some((d) => !Number.isInteger(d) || d < 0 || d > 30)
    ) {
      fail("INVALID_INPUT", "Choose up to 10 reminder days between 0 and 30.");
    }
    const start = args.quietHoursStart.trim();
    const end = args.quietHoursEnd.trim();
    if (
      (start || end) &&
      (!isValidTime(start) || !isValidTime(end) || start === end)
    ) {
      fail(
        "INVALID_INPUT",
        "Set different start and end times for quiet hours.",
      );
    }
    if (args.telegramEnabled) {
      const channel = await ctx.db
        .query("notificationChannels")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .first();
      if (!channel)
        fail("INVALID_INPUT", "Link Telegram before turning it on.");
    }
    await patchPreferences(ctx, userId, {
      emailEnabled: args.emailEnabled,
      inAppEnabled: args.inAppEnabled,
      telegramEnabled: args.telegramEnabled,
      deadlineLeadDays: Array.from(new Set(args.deadlineLeadDays)).sort(
        (a, b) => b - a,
      ),
      quietHoursStart: start || undefined,
      quietHoursEnd: end || undefined,
      timezone,
      unsubscribedAt: undefined,
    });
    return null;
  },
});

export const startTelegramLink = mutation({
  args: { handle: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    if (!isPhotonConfigured()) {
      return { available: false as const };
    }
    const handle = (args.handle ?? "").trim().replace(/^@/, "");
    if (handle && !/^[A-Za-z0-9_]{3,64}$/.test(handle)) {
      fail("INVALID_INPUT", "Enter a valid Telegram username.");
    }
    await limitAction(ctx, userId, "telegram-link", 10, HOUR_MS);
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    const code = Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase();
    const previous = await ctx.db
      .query("channelLinkCodes")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    for (const row of previous) await ctx.db.delete(row._id);
    const now = Date.now();
    const expiresAt = now + 15 * 60_000;
    await ctx.db.insert("channelLinkCodes", {
      userId,
      codeHash: await sha256(code),
      ...(handle ? { requestedHandle: handle } : {}),
      expiresAt,
      createdAt: now,
    });
    return { available: true as const, code, expiresAt };
  },
});

export const completeTelegramLink = internalMutation({
  args: {
    codeHash: v.string(),
    spaceId: v.string(),
    senderId: v.string(),
    handle: v.string(),
    username: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const link = await ctx.db
      .query("channelLinkCodes")
      .withIndex("by_code", (q) => q.eq("codeHash", args.codeHash))
      .unique();
    if (!link) return { linked: false, reason: "invalid_code" };
    if (link.expiresAt <= Date.now()) {
      await ctx.db.delete(link._id);
      return { linked: false, reason: "expired" };
    }
    if (await isDeletedUser(ctx, link.userId)) {
      return { linked: false, reason: "deleted" };
    }
    const sameSpace = await ctx.db
      .query("notificationChannels")
      .withIndex("by_space", (q) => q.eq("spaceId", args.spaceId))
      .collect();
    if (sameSpace.some((row) => row.userId !== link.userId)) {
      return { linked: false, reason: "already_linked" };
    }
    const own = await ctx.db
      .query("notificationChannels")
      .withIndex("by_user", (q) => q.eq("userId", link.userId))
      .collect();
    for (const row of own) await ctx.db.delete(row._id);
    const handle = args.username || link.requestedHandle || args.handle;
    await ctx.db.insert("notificationChannels", {
      userId: link.userId,
      channel: "telegram",
      spaceId: args.spaceId,
      senderId: args.senderId,
      ...(handle ? { handle: handle.slice(0, 120) } : {}),
      linkedAt: Date.now(),
    });
    await ctx.db.delete(link._id);
    await patchPreferences(ctx, link.userId, {
      telegramEnabled: true,
      telegramChatId: args.spaceId,
    });
    return { linked: true, reason: "linked" };
  },
});

export const unlinkTelegram = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireCurrentUserId(ctx);
    for (const table of ["notificationChannels", "channelLinkCodes"] as const) {
      const rows = await ctx.db
        .query(table)
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect();
      for (const row of rows) await ctx.db.delete(row._id);
    }
    await patchPreferences(ctx, userId, {
      telegramEnabled: false,
      telegramChatId: undefined,
    });
    return null;
  },
});

export const inbox = query({
  args: { unreadOnly: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return { signedIn: false, items: [], unread: 0 };
    const unreadRows = await ctx.db
      .query("notifications")
      .withIndex("by_user_unread", (q) =>
        q.eq("userId", userId).eq("readAt", undefined),
      )
      .order("desc")
      .take(100);
    const items = args.unreadOnly
      ? unreadRows.slice(0, 50)
      : await ctx.db
          .query("notifications")
          .withIndex("by_user_created", (q) => q.eq("userId", userId))
          .order("desc")
          .take(50);
    return { signedIn: true, items, unread: unreadRows.length };
  },
});

export const setRead = mutation({
  args: { notificationId: v.id("notifications"), read: v.boolean() },
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const row = await ctx.db.get(args.notificationId);
    if (!row || row.userId !== userId) {
      return fail("NOT_FOUND", "Notification not found.");
    }
    await ctx.db.patch(row._id, {
      readAt: args.read ? (row.readAt ?? Date.now()) : undefined,
    });
    return null;
  },
});

export const markAllRead = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireCurrentUserId(ctx);
    const rows = await ctx.db
      .query("notifications")
      .withIndex("by_user_unread", (q) =>
        q.eq("userId", userId).eq("readAt", undefined),
      )
      .take(500);
    const now = Date.now();
    for (const row of rows) await ctx.db.patch(row._id, { readAt: now });
    return rows.length;
  },
});

export const matchDrop = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return null;
    const drop = await ctx.db
      .query("matchDrops")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    if (!drop) return null;
    const matches = [];
    for (const match of drop.matches) {
      const opportunity = await ctx.db.get(match.opportunityId);
      if (!opportunity) continue;
      const source = opportunity.sourceId
        ? await ctx.db.get(opportunity.sourceId)
        : null;
      matches.push({
        ...match,
        status: opportunity.status,
        sourceUrl: source?.url ?? null,
      });
    }
    return { deliveredAt: drop.deliveredAt, checked: drop.checked, matches };
  },
});
