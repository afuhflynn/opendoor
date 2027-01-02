import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getCurrentUserId, requireCurrentUserId } from "./lib/auth";
import { enforceRateLimit } from "./lib/rateLimit";
import {
  savedOpportunityDoc,
  savedWithOpportunity,
  watchCadence,
} from "./validators";

export const listMine = query({
  args: {},
  returns: v.array(savedWithOpportunity),
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return [];
    const savedRows = await ctx.db
      .query("savedOpportunities")
      .withIndex("by_user_saved", (q) => q.eq("userId", userId))
      .order("desc")
      .take(200);

    const results = [];
    for (const saved of savedRows) {
      const opportunity = await ctx.db.get(saved.opportunityId);
      if (opportunity) results.push({ saved, opportunity });
    }
    return results;
  },
});

export const getMineForOpportunity = query({
  args: { opportunityId: v.id("opportunities") },
  returns: v.union(savedOpportunityDoc, v.null()),
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return null;
    const saved = await ctx.db
      .query("savedOpportunities")
      .withIndex("by_user_opportunity", (q) =>
        q.eq("userId", userId).eq("opportunityId", args.opportunityId),
      )
      .unique();
    return saved ?? null;
  },
});

export const toggle = mutation({
  args: { opportunityId: v.id("opportunities") },
  returns: v.object({ saved: v.boolean() }),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    await enforceRateLimit(ctx, "savedToggle", userId);

    const opportunity = await ctx.db.get(args.opportunityId);
    if (!opportunity) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Opportunity not found.",
      });
    }

    const existing = await ctx.db
      .query("savedOpportunities")
      .withIndex("by_user_opportunity", (q) =>
        q.eq("userId", userId).eq("opportunityId", args.opportunityId),
      )
      .unique();

    if (existing) {
      await ctx.db.delete(existing._id);
      return { saved: false };
    }

    await ctx.db.insert("savedOpportunities", {
      userId,
      opportunityId: args.opportunityId,
      savedAt: Date.now(),
      watchEnabled: false,
      watchCadence: "weekly",
    });
    return { saved: true };
  },
});

/**
 * Idempotent save used by the Research Copilot after explicit user approval.
 * Never unsaves an opportunity that is already saved.
 */
export const save = mutation({
  args: {
    opportunityId: v.id("opportunities"),
    watch: v.optional(v.boolean()),
    watchCadence: v.optional(watchCadence),
    note: v.optional(v.string()),
  },
  returns: v.object({ saved: v.literal(true), watchEnabled: v.boolean() }),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    await enforceRateLimit(ctx, "savedToggle", userId);

    const opportunity = await ctx.db.get(args.opportunityId);
    if (!opportunity) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Opportunity not found.",
      });
    }

    const existing = await ctx.db
      .query("savedOpportunities")
      .withIndex("by_user_opportunity", (q) =>
        q.eq("userId", userId).eq("opportunityId", args.opportunityId),
      )
      .unique();

    const trimmedNote = args.note?.trim();
    if (existing) {
      const watchEnabled = args.watch ?? existing.watchEnabled;
      const patch: {
        watchEnabled: boolean;
        watchCadence?: "daily" | "weekly";
        note?: string;
      } = { watchEnabled };
      if (args.watchCadence) patch.watchCadence = args.watchCadence;
      if (trimmedNote) patch.note = trimmedNote;
      if (
        watchEnabled !== existing.watchEnabled ||
        (args.watchCadence && args.watchCadence !== existing.watchCadence) ||
        (trimmedNote && trimmedNote !== existing.note)
      ) {
        await ctx.db.patch(existing._id, patch);
      }
      return { saved: true as const, watchEnabled };
    }

    const watchEnabled = args.watch ?? false;
    await ctx.db.insert("savedOpportunities", {
      userId,
      opportunityId: args.opportunityId,
      savedAt: Date.now(),
      watchEnabled,
      watchCadence: args.watchCadence ?? "weekly",
      ...(trimmedNote ? { note: trimmedNote } : {}),
    });
    return { saved: true as const, watchEnabled };
  },
});

export const setWatch = mutation({
  args: {
    opportunityId: v.id("opportunities"),
    watchEnabled: v.boolean(),
    watchCadence: v.optional(watchCadence),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    await enforceRateLimit(ctx, "savedToggle", userId);

    const existing = await ctx.db
      .query("savedOpportunities")
      .withIndex("by_user_opportunity", (q) =>
        q.eq("userId", userId).eq("opportunityId", args.opportunityId),
      )
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        watchEnabled: args.watchEnabled,
        watchCadence: args.watchCadence ?? existing.watchCadence,
      });
      return null;
    }

    const opportunity = await ctx.db.get(args.opportunityId);
    if (!opportunity) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Opportunity not found.",
      });
    }

    await ctx.db.insert("savedOpportunities", {
      userId,
      opportunityId: args.opportunityId,
      savedAt: Date.now(),
      watchEnabled: args.watchEnabled,
      watchCadence: args.watchCadence ?? "weekly",
    });
    return null;
  },
});

export const updateNote = mutation({
  args: {
    opportunityId: v.id("opportunities"),
    note: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const existing = await ctx.db
      .query("savedOpportunities")
      .withIndex("by_user_opportunity", (q) =>
        q.eq("userId", userId).eq("opportunityId", args.opportunityId),
      )
      .unique();
    if (!existing) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Save this opportunity before adding a note.",
      });
    }
    const trimmed = args.note?.trim();
    await ctx.db.patch(existing._id, { note: trimmed ? trimmed : undefined });
    return null;
  },
});
