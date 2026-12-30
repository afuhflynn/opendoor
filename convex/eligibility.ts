import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import {
  recomputeAssessmentsForOpportunity,
  recomputeAssessmentsForUser,
  upsertAssessment,
} from "./lib/assessments";
import { getCurrentUserId, requireCurrentUserId } from "./lib/auth";
import { enforceRateLimit } from "./lib/rateLimit";
import {
  assessmentWithOpportunity,
  eligibilityAssessmentDoc,
  eligibilityStatus,
} from "./validators";

export const getForOpportunity = query({
  args: { opportunityId: v.id("opportunities") },
  returns: v.union(eligibilityAssessmentDoc, v.null()),
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return null;
    const assessment = await ctx.db
      .query("eligibilityAssessments")
      .withIndex("by_user_opportunity", (q) =>
        q.eq("userId", userId).eq("opportunityId", args.opportunityId),
      )
      .unique();
    return assessment ?? null;
  },
});

export const listMine = query({
  args: {
    status: v.optional(eligibilityStatus),
    limit: v.optional(v.number()),
  },
  returns: v.array(assessmentWithOpportunity),
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return [];
    const limit = Math.min(Math.max(Math.trunc(args.limit ?? 50), 1), 100);

    const statusFilter = args.status;
    const assessments = statusFilter
      ? await ctx.db
          .query("eligibilityAssessments")
          .withIndex("by_user_status", (q) =>
            q.eq("userId", userId).eq("status", statusFilter),
          )
          .collect()
      : await ctx.db
          .query("eligibilityAssessments")
          .withIndex("by_user_score", (q) => q.eq("userId", userId))
          .order("desc")
          .take(200);

    const sorted = [...assessments].sort(
      (a, b) =>
        b.relevanceScore - a.relevanceScore || b.assessedAt - a.assessedAt,
    );

    const results = [];
    for (const assessment of sorted.slice(0, limit)) {
      const opportunity = await ctx.db.get(assessment.opportunityId);
      results.push({ assessment, opportunity: opportunity ?? null });
    }
    return results;
  },
});

export const assessOpportunity = mutation({
  args: { opportunityId: v.id("opportunities") },
  returns: v.id("eligibilityAssessments"),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    await enforceRateLimit(ctx, "assessmentRecompute", userId);

    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (!profile) {
      throw new ConvexError({
        code: "INVALID_INPUT",
        message: "Complete your profile before assessing opportunities.",
      });
    }
    const opportunity = await ctx.db.get(args.opportunityId);
    if (!opportunity) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Opportunity not found.",
      });
    }
    return await upsertAssessment(ctx, userId, profile, opportunity);
  },
});

export const recomputeMine = mutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const userId = await requireCurrentUserId(ctx);
    await enforceRateLimit(ctx, "assessmentRecompute", userId);
    return await recomputeAssessmentsForUser(ctx, userId);
  },
});

export const recomputeForUserInternal = internalMutation({
  args: { userId: v.string() },
  returns: v.number(),
  handler: async (ctx, args) => {
    return await recomputeAssessmentsForUser(ctx, args.userId);
  },
});

export const recomputeForOpportunityInternal = internalMutation({
  args: { opportunityId: v.id("opportunities") },
  returns: v.number(),
  handler: async (ctx, args) => {
    return await recomputeAssessmentsForOpportunity(ctx, args.opportunityId);
  },
});
