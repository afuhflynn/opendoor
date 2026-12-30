import { ConvexError, v } from "convex/values";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { internalQuery, mutation, query } from "./_generated/server";
import { authComponent } from "./auth";
import { recomputeAssessmentsForOpportunity } from "./lib/assessments";
import { resolvePendingWatch } from "./watch";

/**
 * Human review queue for `needs_review` opportunities (BUILD_PLAN §10.2).
 * Access is allowlisted by REVIEWER_EMAILS; when the allowlist is empty the
 * queue is still limited to verified signed-in users (dev convenience).
 */

async function requireReviewer(ctx: QueryCtx | MutationCtx) {
  const user = await authComponent.safeGetAuthUser(ctx);
  if (!user || !user.emailVerified) {
    throw new ConvexError({
      code: "NOT_AUTHENTICATED",
      message: "A verified reviewer session is required.",
    });
  }
  const allowlist = (process.env.REVIEWER_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  const email = String(user.email ?? "").toLowerCase();
  if (allowlist.length > 0 && !allowlist.includes(email)) {
    throw new ConvexError({
      code: "FORBIDDEN",
      message: "Your account is not on the reviewer allowlist.",
    });
  }
  return user;
}

export const reviewerStatus = query({
  args: {},
  returns: v.object({
    signedIn: v.boolean(),
    isReviewer: v.boolean(),
    email: v.optional(v.string()),
  }),
  handler: async (ctx) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) return { signedIn: false, isReviewer: false };
    const allowlist = (process.env.REVIEWER_EMAILS ?? "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean);
    const email = String(user.email ?? "").toLowerCase();
    const isReviewer =
      Boolean(user.emailVerified) &&
      (allowlist.length === 0 || allowlist.includes(email));
    return { signedIn: true, isReviewer, email: email || undefined };
  },
});

export const listNeedsReview = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    await requireReviewer(ctx);
    return await listNeedsReviewDocs(ctx, args.limit);
  },
});

/** Internal queue read for secret-guarded service routes / workflows. */
export const listNeedsReviewInternal = internalQuery({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    return await listNeedsReviewDocs(ctx, args.limit);
  },
});

async function listNeedsReviewDocs(ctx: QueryCtx, limit: number | undefined) {
  const take = Math.min(Math.max(Math.trunc(limit ?? 50), 1), 100);
  const items = await ctx.db
    .query("opportunities")
    .withIndex("by_status", (q) => q.eq("status", "needs_review"))
    .take(200);
  return items.sort((a, b) => b._creationTime - a._creationTime).slice(0, take);
}

export const approve = mutation({
  args: { opportunityId: v.id("opportunities") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireReviewer(ctx);
    const opportunity = await ctx.db.get(args.opportunityId);
    if (!opportunity) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Not found." });
    }
    if (await resolvePendingWatch(ctx, opportunity, "approved")) return null;
    const now = Date.now();
    await ctx.db.patch(args.opportunityId, {
      status: "published",
      verificationStatus: "verified",
      updatedAt: now,
    });
    await recomputeAssessmentsForOpportunity(ctx, args.opportunityId, now);
    return null;
  },
});

export const reject = mutation({
  args: { opportunityId: v.id("opportunities") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireReviewer(ctx);
    const opportunity = await ctx.db.get(args.opportunityId);
    if (!opportunity) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Not found." });
    }
    if (await resolvePendingWatch(ctx, opportunity, "rejected")) return null;
    await ctx.db.patch(args.opportunityId, {
      status: "archived",
      updatedAt: Date.now(),
    });
    return null;
  },
});
