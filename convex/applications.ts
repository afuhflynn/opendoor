import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getCurrentUserId, requireCurrentUserId } from "./lib/auth";
import { assertOwner } from "./lib/authz";
import { enforceRateLimit } from "./lib/rateLimit";
import {
  applicationDoc,
  applicationStage,
  applicationTaskDoc,
  applicationTaskType,
  applicationWithOpportunity,
} from "./validators";

export const listMine = query({
  args: {},
  returns: v.array(applicationWithOpportunity),
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return [];
    const applications = await ctx.db
      .query("applications")
      .withIndex("by_user_updated", (q) => q.eq("userId", userId))
      .order("desc")
      .take(200);
    const results = [];
    for (const application of applications) {
      const opportunity = await ctx.db.get(application.opportunityId);
      results.push({ application, opportunity: opportunity ?? null });
    }
    return results;
  },
});

export const getMineForOpportunity = query({
  args: { opportunityId: v.id("opportunities") },
  returns: v.union(applicationDoc, v.null()),
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return null;
    const application = await ctx.db
      .query("applications")
      .withIndex("by_user_opportunity", (q) =>
        q.eq("userId", userId).eq("opportunityId", args.opportunityId),
      )
      .unique();
    return application ?? null;
  },
});

export const create = mutation({
  args: {
    opportunityId: v.id("opportunities"),
    notes: v.optional(v.string()),
  },
  returns: v.id("applications"),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    await enforceRateLimit(ctx, "applicationWrite", userId);

    const opportunity = await ctx.db.get(args.opportunityId);
    if (!opportunity) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Opportunity not found.",
      });
    }

    const existing = await ctx.db
      .query("applications")
      .withIndex("by_user_opportunity", (q) =>
        q.eq("userId", userId).eq("opportunityId", args.opportunityId),
      )
      .unique();
    if (existing) return existing._id;

    const now = Date.now();
    return await ctx.db.insert("applications", {
      userId,
      opportunityId: args.opportunityId,
      stage: "preparing",
      notes: args.notes?.trim() ?? "",
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const updateStage = mutation({
  args: {
    applicationId: v.id("applications"),
    stage: applicationStage,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    await enforceRateLimit(ctx, "applicationWrite", userId);

    const application = await ctx.db.get(args.applicationId);
    if (!application) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Application not found.",
      });
    }
    assertOwner(application.userId, userId);

    const now = Date.now();
    await ctx.db.patch(application._id, {
      stage: args.stage,
      submittedAt:
        args.stage === "submitted"
          ? (application.submittedAt ?? now)
          : application.submittedAt,
      updatedAt: now,
    });
    return null;
  },
});

export const updateNotes = mutation({
  args: {
    applicationId: v.id("applications"),
    notes: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    await enforceRateLimit(ctx, "applicationWrite", userId);

    const application = await ctx.db.get(args.applicationId);
    if (!application) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Application not found.",
      });
    }
    assertOwner(application.userId, userId);

    await ctx.db.patch(application._id, {
      notes: args.notes.trim(),
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const listTasks = query({
  args: { applicationId: v.id("applications") },
  returns: v.array(applicationTaskDoc),
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return [];
    const application = await ctx.db.get(args.applicationId);
    if (!application || application.userId !== userId) return [];
    return await ctx.db
      .query("applicationTasks")
      .withIndex("by_application", (q) =>
        q.eq("applicationId", args.applicationId),
      )
      .order("asc")
      .collect();
  },
});

export const createTask = mutation({
  args: {
    applicationId: v.id("applications"),
    title: v.string(),
    description: v.optional(v.string()),
    type: v.optional(applicationTaskType),
    dueAt: v.optional(v.number()),
    order: v.optional(v.number()),
  },
  returns: v.id("applicationTasks"),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    await enforceRateLimit(ctx, "taskWrite", userId);

    const application = await ctx.db.get(args.applicationId);
    if (!application) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Application not found.",
      });
    }
    assertOwner(application.userId, userId);

    const title = args.title.trim();
    if (!title) {
      throw new ConvexError({
        code: "INVALID_INPUT",
        message: "Task title is required.",
      });
    }

    let order = args.order;
    if (order === undefined) {
      const existing = await ctx.db
        .query("applicationTasks")
        .withIndex("by_application", (q) =>
          q.eq("applicationId", args.applicationId),
        )
        .collect();
      order = existing.reduce((max, task) => Math.max(max, task.order), -1) + 1;
    }

    return await ctx.db.insert("applicationTasks", {
      applicationId: args.applicationId,
      userId,
      title,
      description: args.description?.trim() || undefined,
      type: args.type ?? "action",
      dueAt: args.dueAt,
      order,
    });
  },
});

export const updateTask = mutation({
  args: {
    taskId: v.id("applicationTasks"),
    title: v.optional(v.string()),
    description: v.optional(v.string()),
    type: v.optional(applicationTaskType),
    dueAt: v.optional(v.union(v.number(), v.null())),
    completed: v.optional(v.boolean()),
    order: v.optional(v.number()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    await enforceRateLimit(ctx, "taskWrite", userId);

    const task = await ctx.db.get(args.taskId);
    if (!task) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Task not found.",
      });
    }
    assertOwner(task.userId, userId);

    if (args.title !== undefined && !args.title.trim()) {
      throw new ConvexError({
        code: "INVALID_INPUT",
        message: "Task title cannot be empty.",
      });
    }

    const now = Date.now();
    await ctx.db.patch(task._id, {
      ...(args.title !== undefined ? { title: args.title.trim() } : {}),
      ...(args.description !== undefined
        ? { description: args.description.trim() || undefined }
        : {}),
      ...(args.type !== undefined ? { type: args.type } : {}),
      ...(args.order !== undefined ? { order: args.order } : {}),
      ...(args.dueAt !== undefined
        ? { dueAt: args.dueAt === null ? undefined : args.dueAt }
        : {}),
      ...(args.completed !== undefined
        ? { completedAt: args.completed ? now : undefined }
        : {}),
    });
    return null;
  },
});

export const deleteTask = mutation({
  args: { taskId: v.id("applicationTasks") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const task = await ctx.db.get(args.taskId);
    if (!task) return null;
    assertOwner(task.userId, userId);
    await ctx.db.delete(task._id);
    return null;
  },
});

export const getMine = query({
  args: { applicationId: v.id("applications") },
  returns: v.union(applicationWithOpportunity, v.null()),
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return null;
    const application = await ctx.db.get(args.applicationId);
    if (!application || application.userId !== userId) return null;
    const opportunity = await ctx.db.get(application.opportunityId);
    return { application, opportunity: opportunity ?? null };
  },
});

export const remove = mutation({
  args: { applicationId: v.id("applications") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const application = await ctx.db.get(args.applicationId);
    if (!application || application.userId !== userId) return null;
    await ctx.db.delete(args.applicationId);
    return null;
  },
});

export const listTasksMine = query({
  args: {},
  returns: v.array(applicationTaskDoc),
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return [];
    return await ctx.db
      .query("applicationTasks")
      .withIndex("by_user_due", (q) => q.eq("userId", userId))
      .order("asc")
      .collect();
  },
});
