import { v } from "convex/values";
import { query } from "./_generated/server";

export const getByOpportunity = query({
  args: { opportunityId: v.id("opportunities") },
  returns: v.array(
    v.object({
      _id: v.id("opportunitySources"),
      _creationTime: v.number(),
      opportunityId: v.optional(v.id("opportunities")),
      url: v.string(),
      canonicalUrl: v.string(),
      sourceType: v.string(),
      publisherDomain: v.string(),
      title: v.string(),
      contentHash: v.string(),
      extractedMarkdown: v.optional(v.string()),
      evidence: v.array(
        v.object({
          field: v.string(),
          value: v.string(),
          quote: v.string(),
          sourceUrl: v.string(),
        }),
      ),
      capturedAt: v.number(),
      lastCheckedAt: v.optional(v.number()),
      lastChangedAt: v.optional(v.number()),
      nextCheckAt: v.optional(v.number()),
      checkIntervalHours: v.number(),
      verificationStatus: v.string(),
      firecrawlMonitorId: v.optional(v.string()),
    }),
  ),
  handler: async (ctx, args) => {
    return await ctx.db
      .query("opportunitySources")
      .withIndex("by_opportunity", (q) =>
        q.eq("opportunityId", args.opportunityId),
      )
      .order("desc")
      .take(50);
  },
});
