import { v } from "convex/values";
import { internal } from "./_generated/api";
import { mutation } from "./_generated/server";
import { requireCurrentUserId } from "./lib/auth";

/**
 * Deletes Convex-owned user data and schedules Supermemory cleanup.
 * Better Auth account/session records are managed by the auth component and
 * may require a separate auth deletion flow; this removes OpenDoor product data.
 */
export const deleteMyData = mutation({
  args: { confirm: v.literal("DELETE") },
  returns: v.object({ ok: v.boolean() }),
  handler: async (ctx, args) => {
    if (args.confirm !== "DELETE") return { ok: false };
    const userId = await requireCurrentUserId(ctx);

    for (const row of await ctx.db
      .query("profileDrafts")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .take(500))
      await ctx.db.delete(row._id);
    for (const row of await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .take(500))
      await ctx.db.delete(row._id);
    for (const row of await ctx.db
      .query("savedOpportunities")
      .withIndex("by_user_saved", (q) => q.eq("userId", userId))
      .take(500))
      await ctx.db.delete(row._id);
    for (const row of await ctx.db
      .query("applications")
      .withIndex("by_user_updated", (q) => q.eq("userId", userId))
      .take(500))
      await ctx.db.delete(row._id);
    for (const row of await ctx.db
      .query("applicationTasks")
      .withIndex("by_user_due", (q) => q.eq("userId", userId))
      .take(500))
      await ctx.db.delete(row._id);
    for (const row of await ctx.db
      .query("notifications")
      .withIndex("by_user_created", (q) => q.eq("userId", userId))
      .take(500))
      await ctx.db.delete(row._id);
    for (const row of await ctx.db
      .query("notificationPreferences")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .take(500))
      await ctx.db.delete(row._id);
    for (const row of await ctx.db
      .query("researchThreads")
      .withIndex("by_user_updated", (q) => q.eq("userId", userId))
      .take(500))
      await ctx.db.delete(row._id);
    for (const row of await ctx.db
      .query("researchMessages")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .take(500))
      await ctx.db.delete(row._id);
    for (const row of await ctx.db
      .query("eligibilityAssessments")
      .withIndex("by_user_score", (q) => q.eq("userId", userId))
      .take(500))
      await ctx.db.delete(row._id);
    for (const row of await ctx.db
      .query("ingestionJobs")
      .withIndex("by_user_created", (q) => q.eq("userId", userId))
      .take(500))
      await ctx.db.delete(row._id);
    for (const row of await ctx.db
      .query("aiRuns")
      .withIndex("by_user_created", (q) => q.eq("userId", userId))
      .take(500))
      await ctx.db.delete(row._id);

    await ctx.scheduler.runAfter(
      0,
      internal.memoryActions.deleteUserMemoryAction,
      {
        userId,
      },
    );

    return { ok: true };
  },
});
