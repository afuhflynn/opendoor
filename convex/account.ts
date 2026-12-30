import { v } from "convex/values";
import { deleteUserMemory } from "../lib/memory/supermemory";
import { components, internal } from "./_generated/api";
import {
  action,
  internalAction,
  internalMutation,
  internalQuery,
} from "./_generated/server";
import { authComponent } from "./auth";
import { fail, isDeletedUser } from "./lib/notify";

/**
 * Account deletion is transactional for OpenDoor data in batches, followed by
 * Better Auth component cleanup and Supermemory namespace deletion.
 * A tombstone containing only the opaque user id prevents delayed workflows
 * from recreating data.
 */
export const begin = internalMutation({
  args: { userId: v.string(), email: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const now = Date.now();
    let deletion = await ctx.db
      .query("accountDeletions")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .first();
    if (!deletion) {
      const existingMemory = await ctx.db
        .query("userMemory")
        .withIndex("by_user", (q) => q.eq("userId", args.userId))
        .first();
      const id = await ctx.db.insert("accountDeletions", {
        userId: args.userId,
        ...(args.email ? { email: args.email } : {}),
        status: "pending",
        authDeleted: false,
        memoryDeleted: false,
        memoryRequired: Boolean(
          existingMemory || process.env.SUPERMEMORY_API_KEY,
        ),
        attempts: 0,
        createdAt: now,
        updatedAt: now,
      });
      deletion = await ctx.db.get(id);
    }
    if (!deletion) throw new Error("Could not start account deletion.");

    const memory = await ctx.db
      .query("userMemory")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .first();
    // Keep the sync lock until external deletion, so an in-flight sync cannot
    // recreate the namespace afterwards.
    const locked = Boolean(memory?.lockUntil && memory.lockUntil > now);
    if (locked) return { done: false, locked: true };

    const u = args.userId;
    const rows = [
      ...(await ctx.db
        .query("profiles")
        .withIndex("by_user", (q) => q.eq("userId", u))
        .take(100)),
      ...(await ctx.db
        .query("profileDrafts")
        .withIndex("by_user", (q) => q.eq("userId", u))
        .take(100)),
      ...(await ctx.db
        .query("savedOpportunities")
        .withIndex("by_user_saved", (q) => q.eq("userId", u))
        .take(100)),
      ...(await ctx.db
        .query("applications")
        .withIndex("by_user_stage", (q) => q.eq("userId", u))
        .take(100)),
      ...(await ctx.db
        .query("applicationTasks")
        .withIndex("by_user_due", (q) => q.eq("userId", u))
        .take(100)),
      ...(await ctx.db
        .query("notifications")
        .withIndex("by_user_created", (q) => q.eq("userId", u))
        .take(100)),
      ...(await ctx.db
        .query("notificationPreferences")
        .withIndex("by_user", (q) => q.eq("userId", u))
        .take(100)),
      ...(await ctx.db
        .query("researchThreads")
        .withIndex("by_user_updated", (q) => q.eq("userId", u))
        .take(100)),
      ...(await ctx.db
        .query("researchMessages")
        .withIndex("by_user", (q) => q.eq("userId", u))
        .take(100)),
      ...(await ctx.db
        .query("ingestionJobs")
        .withIndex("by_user_created", (q) => q.eq("userId", u))
        .take(100)),
      ...(await ctx.db
        .query("aiRuns")
        .withIndex("by_user_created", (q) => q.eq("userId", u))
        .take(100)),
      ...(await ctx.db
        .query("eligibilityAssessments")
        .withIndex("by_user_opportunity", (q) => q.eq("userId", u))
        .take(100)),
      ...(await ctx.db
        .query("notificationDeliveries")
        .withIndex("by_user", (q) => q.eq("userId", u))
        .take(100)),
      ...(await ctx.db
        .query("notificationChannels")
        .withIndex("by_user", (q) => q.eq("userId", u))
        .take(100)),
      ...(await ctx.db
        .query("channelLinkCodes")
        .withIndex("by_user", (q) => q.eq("userId", u))
        .take(100)),
      ...(await ctx.db
        .query("matchDrops")
        .withIndex("by_user", (q) => q.eq("userId", u))
        .take(100)),
      ...(await ctx.db
        .query("userMemory")
        .withIndex("by_user", (q) => q.eq("userId", u))
        .take(100)),
      ...(await ctx.db
        .query("workflowLimits")
        .withIndex("by_user", (q) => q.eq("userId", u))
        .take(100)),
    ];
    const selected = rows.slice(0, 500);
    for (const row of selected) await ctx.db.delete(row._id);
    return { done: rows.length < 100, locked: false };
  },
});

export const getDeletion = internalQuery({
  args: { userId: v.string() },
  handler: async (ctx, args) =>
    await ctx.db
      .query("accountDeletions")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .first(),
});

export const deleteAuth = internalMutation({
  args: { userId: v.string() },
  handler: async (ctx, { userId }) => {
    const deletion = await ctx.db
      .query("accountDeletions")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    if (!deletion) throw new Error("Account deletion was not requested.");
    if (deletion.authDeleted) return { done: true };
    const adapter = components.betterAuth.adapter;
    const paginationOpts = { numItems: 100, cursor: null };
    let done = true;

    for (const model of ["session", "account", "twoFactor"] as const) {
      const result = await ctx.runMutation(adapter.deleteMany, {
        input: { model, where: [{ field: "userId", value: userId }] },
        paginationOpts,
      });
      if (!result.isDone) done = false;
    }

    const verificationGroups: {
      field: "value" | "identifier";
      value: string;
    }[] = [{ field: "value", value: userId }];
    if (deletion.email) {
      for (const type of [
        "sign-in",
        "email-verification",
        "forget-password",
        "change-email",
      ]) {
        verificationGroups.push({
          field: "identifier",
          value: `${type}-otp-${deletion.email}`,
        });
      }
      verificationGroups.push({ field: "identifier", value: deletion.email });
    }
    for (const where of verificationGroups) {
      const result = await ctx.runMutation(adapter.deleteMany, {
        input: { model: "verification", where: [where] },
        paginationOpts,
      });
      if (!result.isDone) done = false;
    }

    if (done) {
      await ctx.runMutation(adapter.deleteOne, {
        input: { model: "user", where: [{ field: "_id", value: userId }] },
      });
      await ctx.db.patch(deletion._id, {
        authDeleted: true,
        email: undefined,
        updatedAt: Date.now(),
      });
    }
    return { done };
  },
});

export const markCleanup = internalMutation({
  args: { userId: v.string(), memoryDeleted: v.boolean() },
  handler: async (ctx, args) => {
    const row = await ctx.db
      .query("accountDeletions")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .first();
    if (!row) return null;
    const memoryDeleted = row.memoryDeleted || args.memoryDeleted;
    await ctx.db.patch(row._id, {
      memoryDeleted,
      attempts: row.attempts + 1,
      status: row.authDeleted && memoryDeleted ? "completed" : "pending",
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const cleanup = internalAction({
  args: { userId: v.string() },
  handler: async (
    ctx,
    { userId },
  ): Promise<{ deleted: boolean; pending: boolean }> => {
    try {
      let localDone = false;
      for (let i = 0; i < 20; i++) {
        const result = await ctx.runMutation(internal.account.begin, {
          userId,
        });
        if (result.locked) break;
        if (result.done) {
          localDone = true;
          break;
        }
      }
      if (!localDone) throw new Error("Local cleanup is not finished.");

      let authDone = false;
      for (let i = 0; i < 20; i++) {
        const result = await ctx.runMutation(internal.account.deleteAuth, {
          userId,
        });
        if (result.done) {
          authDone = true;
          break;
        }
      }
      const row = await ctx.runQuery(internal.account.getDeletion, { userId });
      let memoryDeleted = row?.memoryDeleted ?? false;
      if (!memoryDeleted) {
        const result = await deleteUserMemory(userId);
        memoryDeleted =
          result.status === "deleted" ||
          (result.status === "skipped" && !row?.memoryRequired);
      }
      await ctx.runMutation(internal.account.markCleanup, {
        userId,
        memoryDeleted,
      });
      if (!authDone || !memoryDeleted) {
        throw new Error("External cleanup is pending.");
      }
      return { deleted: true, pending: false };
    } catch {
      const row = await ctx.runQuery(internal.account.getDeletion, { userId });
      const attempts = row?.attempts ?? 0;
      await ctx.scheduler.runAfter(
        Math.min(60, 2 ** Math.min(attempts, 6)) * 60_000,
        internal.account.cleanup,
        { userId },
      );
      console.warn(JSON.stringify({ event: "account.deletion.pending" }));
      return { deleted: true, pending: true };
    }
  },
});

export const deleteMine = action({
  args: { confirmation: v.string() },
  handler: async (
    ctx,
    args,
  ): Promise<{ deleted: boolean; pending: boolean }> => {
    if (args.confirmation !== "DELETE") {
      return fail("INVALID_INPUT", "Type DELETE to confirm account deletion.");
    }
    let userId: string | null = null;
    let email: string | undefined;
    if (process.env.NODE_ENV === "test") {
      const identity = await ctx.auth.getUserIdentity();
      userId = identity?.subject ?? null;
      email = identity?.email;
    } else {
      const user = await authComponent.safeGetAuthUser(ctx);
      if (user?.emailVerified) {
        userId = String(user._id);
        email = user.email;
      }
    }
    if (!userId) return fail("NOT_AUTHENTICATED", "Authentication required.");

    // Record the request first, even if the subsequent call is interrupted.
    await ctx.runMutation(internal.account.begin, {
      userId,
      ...(email ? { email } : {}),
    });
    await ctx.runMutation(internal.account.enqueueCleanup, { userId });
    return await ctx.runAction(internal.account.cleanup, { userId });
  },
});

export const enqueueCleanup = internalMutation({
  args: { userId: v.string() },
  handler: async (ctx, { userId }) => {
    if (!(await isDeletedUser(ctx, userId))) return null;
    // Durable watchdog in case the action stops before finishing.
    await ctx.scheduler.runAfter(10 * 60_000, internal.account.resume, {
      userId,
    });
    return null;
  },
});

export const resume = internalAction({
  args: { userId: v.string() },
  handler: async (ctx, { userId }): Promise<void> => {
    const row = await ctx.runQuery(internal.account.getDeletion, { userId });
    if (row && row.status === "pending") {
      // Retry only if no recent attempt is likely to be running.
      if (Date.now() - row.updatedAt >= 5 * 60_000) {
        const result = await ctx.runAction(internal.account.cleanup, {
          userId,
        });
        if (!result.pending) return;
      }
      await ctx.scheduler.runAfter(30 * 60_000, internal.account.resume, {
        userId,
      });
    }
  },
});
