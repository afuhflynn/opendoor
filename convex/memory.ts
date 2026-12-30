import { v } from "convex/values";
import { applyMemoryToRelevance } from "../lib/memory/ranking";
import {
  deleteUserMemory,
  retrieveMemoryContext,
  syncProfileMemory,
} from "../lib/memory/supermemory";
import { internal } from "./_generated/api";
import { action, internalAction, internalMutation } from "./_generated/server";
import { authComponent } from "./auth";
import { buildAssessment } from "./lib/assessments";
import { isDeletedUser } from "./lib/notify";

export const beginSync = internalMutation({
  args: { userId: v.string() },
  handler: async (ctx, { userId }) => {
    if (await isDeletedUser(ctx, userId)) return { state: "deleted" as const };
    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (!profile) return { state: "deleted" as const };
    const row = await ctx.db
      .query("userMemory")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    const now = Date.now();
    if (row?.lockUntil && row.lockUntil > now)
      return { state: "busy" as const };
    if (row) {
      await ctx.db.patch(row._id, { lockUntil: now + 60_000 });
    } else {
      await ctx.db.insert("userMemory", {
        userId,
        status: "pending",
        updatedAt: profile.updatedAt,
        lockUntil: now + 60_000,
        context: [],
      });
    }
    return {
      state: "ready" as const,
      version: profile.updatedAt,
      profile: {
        fieldOfStudy: profile.fieldOfStudy,
        skills: profile.skills,
        interests: profile.interests,
        careerGoals: profile.careerGoals,
        entrepreneurshipInterests: profile.entrepreneurshipInterests,
        preferredCategories: profile.preferredCategories,
        preferredFunding: profile.preferredFunding,
        preferredLocations: profile.preferredLocations,
        preferredWorkModes: profile.preferredWorkModes,
      },
    };
  },
});

export const finishSync = internalMutation({
  args: {
    userId: v.string(),
    version: v.number(),
    status: v.union(
      v.literal("synced"),
      v.literal("degraded"),
      v.literal("skipped"),
    ),
    context: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    if (await isDeletedUser(ctx, args.userId))
      return { deleted: true, changed: false };
    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .unique();
    const row = await ctx.db
      .query("userMemory")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .first();
    const now = Date.now();
    if (!profile || !row) return { deleted: false, changed: false };
    const changed = profile.updatedAt !== args.version;
    await ctx.db.patch(row._id, {
      lockUntil: undefined,
      status: args.status === "skipped" ? "degraded" : args.status,
      updatedAt: args.version,
      ...(args.status === "synced" ? { syncedAt: now } : {}),
      context: changed ? [] : args.context,
    });

    if (!changed && args.context.length > 0 && profile.onboardingCompletedAt) {
      const assessments = await ctx.db
        .query("eligibilityAssessments")
        .withIndex("by_user_opportunity", (q) => q.eq("userId", args.userId))
        .take(200);
      for (const existing of assessments) {
        const opportunity = await ctx.db.get(existing.opportunityId);
        if (!opportunity || opportunity.status !== "published") continue;
        const base = buildAssessment(profile, opportunity, now);
        const relevance = applyMemoryToRelevance(
          base.relevanceScore,
          base.relevanceReasons,
          opportunity,
          args.context,
        );
        await ctx.db.patch(existing._id, {
          ...base,
          relevanceScore: relevance.score,
          relevanceReasons: relevance.reasons,
        });
      }
    }
    return { deleted: false, changed };
  },
});

export const sync = internalAction({
  args: { userId: v.string(), attempt: v.optional(v.number()) },
  handler: async (ctx, args): Promise<void> => {
    const start = await ctx.runMutation(internal.memory.beginSync, {
      userId: args.userId,
    });
    if (start.state === "busy") {
      await ctx.scheduler.runAfter(15_000, internal.memory.sync, args);
      return;
    }
    if (start.state !== "ready") return;
    const result = await syncProfileMemory(args.userId, start.profile);
    const retrieved =
      result.status === "synced"
        ? await retrieveMemoryContext(args.userId)
        : { status: "skipped" as const, context: [] };
    const finished = await ctx.runMutation(internal.memory.finishSync, {
      userId: args.userId,
      version: start.version,
      status: result.status,
      context: retrieved.context,
    });
    if (finished.deleted) {
      await deleteUserMemory(args.userId);
      return;
    }
    if (finished.changed) {
      await ctx.scheduler.runAfter(0, internal.memory.sync, {
        userId: args.userId,
      });
      return;
    }
    const attempt = args.attempt ?? 0;
    if (result.status === "degraded" && attempt < 3) {
      await ctx.scheduler.runAfter(
        60_000 * 2 ** attempt,
        internal.memory.sync,
        { userId: args.userId, attempt: attempt + 1 },
      );
    }
  },
});

/** Refreshes ranking using stored memory; canonical Convex data is the fallback. */
export const storeRankingContext = internalMutation({
  args: { userId: v.string(), context: v.array(v.string()) },
  handler: async (ctx, args) => {
    if (await isDeletedUser(ctx, args.userId)) return null;
    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .unique();
    if (!profile?.onboardingCompletedAt) return null;
    const now = Date.now();
    for (const existing of await ctx.db
      .query("eligibilityAssessments")
      .withIndex("by_user_opportunity", (q) => q.eq("userId", args.userId))
      .take(200)) {
      const opportunity = await ctx.db.get(existing.opportunityId);
      if (!opportunity || opportunity.status !== "published") continue;
      const base = buildAssessment(profile, opportunity, now);
      const relevance = applyMemoryToRelevance(
        base.relevanceScore,
        base.relevanceReasons,
        opportunity,
        args.context,
      );
      await ctx.db.patch(existing._id, {
        ...base,
        relevanceScore: relevance.score,
        relevanceReasons: relevance.reasons,
      });
    }
    return null;
  },
});

export const refreshMine = action({
  args: {},
  handler: async (ctx): Promise<{ available: boolean; context: string[] }> => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user?.emailVerified) {
      return { available: false, context: [] };
    }
    const userId = String(user._id);
    const result = await retrieveMemoryContext(userId);
    const context = result.context.filter(Boolean).slice(0, 5);
    if (!result.context.length) return { available: false, context: [] };
    await ctx.runMutation(internal.memory.storeRankingContext, {
      userId,
      context,
    });
    return { available: true, context };
  },
});
