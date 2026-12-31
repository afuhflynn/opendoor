import { v } from "convex/values";
import { query } from "./_generated/server";
import { getCurrentUserId } from "./lib/auth";

export const listOverview = query({
  args: {},
  returns: v.array(
    v.object({
      saved: v.object({
        _id: v.id("savedOpportunities"),
        _creationTime: v.number(),
        userId: v.string(),
        opportunityId: v.id("opportunities"),
        savedAt: v.number(),
        watchEnabled: v.boolean(),
        watchCadence: v.string(),
        note: v.optional(v.string()),
      }),
      opportunity: v.union(
        v.object({
          _id: v.id("opportunities"),
          _creationTime: v.number(),
          slug: v.string(),
          title: v.string(),
          organization: v.string(),
          category: v.string(),
          fundingType: v.string(),
          locationScope: v.string(),
          workModes: v.array(v.string()),
          countries: v.array(v.string()),
          deadlineType: v.string(),
          deadlineAt: v.optional(v.number()),
          status: v.string(),
          verificationStatus: v.string(),
        }),
        v.null(),
      ),
    }),
  ),
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return [];

    const savedRows = await ctx.db
      .query("savedOpportunities")
      .withIndex("by_user_saved", (q) => q.eq("userId", userId))
      .order("desc")
      .filter((q) => q.eq(q.field("watchEnabled"), true))
      .take(200);

    const results = [];
    for (const saved of savedRows) {
      const opportunity = await ctx.db.get(saved.opportunityId);
      results.push({
        saved,
        opportunity: opportunity ?? null,
      });
    }
    return results;
  },
});

export const listChanges = query({
  args: { limit: v.optional(v.number()) },
  returns: v.array(
    v.object({
      snapshot: v.object({
        _id: v.id("opportunitySnapshots"),
        _creationTime: v.number(),
        opportunityId: v.id("opportunities"),
        sourceId: v.id("opportunitySources"),
        capturedAt: v.number(),
        contentHash: v.string(),
        changedFields: v.array(
          v.object({
            field: v.string(),
            previous: v.optional(v.string()),
            current: v.optional(v.string()),
            summary: v.string(),
          }),
        ),
        changeSummary: v.string(),
        notifiedAt: v.optional(v.number()),
      }),
      opportunity: v.union(
        v.object({
          _id: v.id("opportunities"),
          _creationTime: v.number(),
          slug: v.string(),
          title: v.string(),
          organization: v.string(),
        }),
        v.null(),
      ),
    }),
  ),
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return [];

    const limit = Math.min(Math.max(Math.trunc(args.limit ?? 50), 1), 200);

    // Opportunities the user is watching (watch-enabled saved rows).
    const watched = await ctx.db
      .query("savedOpportunities")
      .withIndex("by_user_saved", (q) => q.eq("userId", userId))
      .filter((q) => q.eq(q.field("watchEnabled"), true))
      .take(200);

    const watchedOppIds = new Set(
      watched.map((row) => row.opportunityId.toString()),
    );

    const snapshots = await ctx.db
      .query("opportunitySnapshots")
      .order("desc")
      .take(500);

    const results = [];
    for (const snapshot of snapshots) {
      if (!watchedOppIds.has(snapshot.opportunityId.toString())) continue;
      const opportunity = await ctx.db.get(snapshot.opportunityId);
      results.push({
        snapshot,
        opportunity: opportunity ?? null,
      });
      if (results.length >= limit) break;
    }
    return results;
  },
});
