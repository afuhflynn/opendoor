import {
  type EligibilityOpportunity,
  type EligibilityProfile,
  ENGINE_VERSION,
  evaluateEligibility,
} from "../../lib/eligibility/engine";
import { scoreRelevance } from "../../lib/eligibility/ranking";
import { applyMemoryToRelevance } from "../../lib/memory/ranking";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

export function buildAssessment(
  profile: EligibilityProfile,
  opportunity: EligibilityOpportunity & {
    title?: string;
    organization?: string;
    category?: string;
    summary?: string;
    description?: string;
    locationScope?: string;
    countries?: string[];
    workModes?: string[];
    fundingType?: string;
    benefits?: string[];
  },
  now: number = Date.now(),
) {
  const eligibility = evaluateEligibility(profile, opportunity, now);
  const relevance = scoreRelevance(profile, opportunity);
  return {
    status: eligibility.status,
    checks: eligibility.checks,
    missingInfo: eligibility.missingInfo,
    relevanceScore: relevance.score,
    relevanceReasons: relevance.reasons,
    engineVersion: ENGINE_VERSION,
    assessedAt: now,
  };
}

export async function upsertAssessment(
  ctx: MutationCtx,
  userId: string,
  profile: Doc<"profiles">,
  opportunity: Doc<"opportunities">,
  now: number = Date.now(),
) {
  const existing = await ctx.db
    .query("eligibilityAssessments")
    .withIndex("by_user_opportunity", (q) =>
      q.eq("userId", userId).eq("opportunityId", opportunity._id),
    )
    .unique();
  const data = buildAssessment(profile, opportunity, now);
  const memory = await ctx.db
    .query("userMemory")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .first();
  if (memory && memory.context.length > 0 && process.env.SUPERMEMORY_API_KEY) {
    const relevance = applyMemoryToRelevance(
      data.relevanceScore,
      data.relevanceReasons,
      opportunity,
      memory.context,
    );
    data.relevanceScore = relevance.score;
    data.relevanceReasons = relevance.reasons;
  }
  if (existing) {
    await ctx.db.patch(existing._id, data);
    return existing._id;
  }
  return await ctx.db.insert("eligibilityAssessments", {
    userId,
    opportunityId: opportunity._id,
    ...data,
  });
}

export async function recomputeAssessmentsForUser(
  ctx: MutationCtx,
  userId: string,
  now: number = Date.now(),
) {
  const profile = await ctx.db
    .query("profiles")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
  if (!profile || !profile.onboardingCompletedAt) return 0;

  const opportunities = await ctx.db
    .query("opportunities")
    .withIndex("by_status", (q) => q.eq("status", "published"))
    .take(200);
  for (const opportunity of opportunities) {
    await upsertAssessment(ctx, userId, profile, opportunity, now);
  }
  return opportunities.length;
}

export async function recomputeAssessmentsForOpportunity(
  ctx: MutationCtx,
  opportunityId: Id<"opportunities">,
  now: number = Date.now(),
) {
  const opportunity = await ctx.db.get(opportunityId);
  if (!opportunity || opportunity.status !== "published") return 0;

  const profiles = await ctx.db.query("profiles").collect();
  let count = 0;
  for (const profile of profiles) {
    if (!profile.onboardingCompletedAt) continue;
    await upsertAssessment(ctx, profile.userId, profile, opportunity, now);
    count += 1;
  }
  return count;
}
