import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import {
  recomputeAssessmentsForOpportunity,
  recomputeAssessmentsForUser,
} from "./lib/assessments";

const MAX_PROFILES = 200;
const MAX_MATCHES = 20;

export const getProfileByUserId = internalQuery({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .unique();
  },
});

export const listCompletedProfiles = internalQuery({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const limit = Math.min(Math.max(args.limit ?? 100, 1), MAX_PROFILES);
    const profiles = await ctx.db.query("profiles").take(500);
    return profiles
      .filter((p) => !!p.onboardingCompletedAt)
      .slice(0, limit)
      .map((p) => ({
        userId: p.userId,
        displayName: p.displayName,
        countryOfResidence: p.countryOfResidence,
        fieldOfStudy: p.fieldOfStudy,
        careerGoals: p.careerGoals,
        interests: p.interests,
      }));
  },
});

export const getTopMatchesForUser = internalQuery({
  args: {
    userId: v.string(),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = Math.min(Math.max(args.limit ?? 5, 1), MAX_MATCHES);
    const assessments = await ctx.db
      .query("eligibilityAssessments")
      .withIndex("by_user_score", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(60);

    const eligible = assessments.filter(
      (a) => a.status === "eligible" || a.status === "potentially_eligible",
    );
    const pool = (eligible.length > 0 ? eligible : assessments).slice(0, limit);

    const results = [];
    for (const assessment of pool) {
      const opportunity = await ctx.db.get(assessment.opportunityId);
      if (!opportunity || opportunity.status !== "published") continue;
      results.push({
        opportunityId: opportunity._id,
        slug: opportunity.slug,
        title: opportunity.title,
        organization: opportunity.organization,
        category: opportunity.category,
        deadlineAt: opportunity.deadlineAt ?? null,
        relevanceScore: assessment.relevanceScore ?? 0,
        relevanceReasons: assessment.relevanceReasons ?? [],
        status: assessment.status,
      });
    }
    return results;
  },
});

export const recomputeForUser = internalMutation({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    const count = await recomputeAssessmentsForUser(ctx, args.userId);
    return { assessed: count };
  },
});

export const recomputeForOpportunity = internalMutation({
  args: { opportunityId: v.id("opportunities") },
  handler: async (ctx, args) => {
    const count = await recomputeAssessmentsForOpportunity(
      ctx,
      args.opportunityId,
    );
    return { assessed: count };
  },
});

export const listDueWatchSources = internalQuery({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const limit = Math.min(Math.max(args.limit ?? 25, 1), 100);
    const now = Date.now();
    // Sources whose next check is due (or never scheduled) and are linked to a published opp.
    const sources = await ctx.db.query("opportunitySources").take(300);
    const due = sources
      .filter((s) => {
        const next = s.nextCheckAt;
        return next === undefined || next <= now;
      })
      .slice(0, limit);

    const result = [];
    for (const source of due) {
      if (!source.opportunityId) continue;
      const opp = await ctx.db.get(source.opportunityId);
      if (!opp || opp.status !== "published") continue;
      result.push({
        sourceId: source._id,
        opportunityId: opp._id,
        url: source.url,
        canonicalUrl: source.canonicalUrl,
        contentHash: source.contentHash,
        checkIntervalHours: source.checkIntervalHours ?? 24,
        opportunityTitle: opp.title,
      });
    }
    return result;
  },
});

const changedFieldValidator = v.object({
  field: v.string(),
  previous: v.optional(v.string()),
  current: v.optional(v.string()),
  summary: v.string(),
});

export const recordWatchCheck = internalMutation({
  args: {
    sourceId: v.id("opportunitySources"),
    contentHash: v.optional(v.string()),
    changed: v.boolean(),
    changeSummary: v.optional(v.string()),
    changedFields: v.optional(v.array(changedFieldValidator)),
  },
  handler: async (ctx, args) => {
    const source = await ctx.db.get(args.sourceId);
    if (!source) return { ok: false as const };
    const now = Date.now();
    const nextCheckAt =
      now + (source.checkIntervalHours ?? 24) * 60 * 60 * 1000;
    await ctx.db.patch(args.sourceId, {
      lastCheckedAt: now,
      nextCheckAt,
      ...(args.changed ? { lastChangedAt: now } : {}),
      ...(args.contentHash ? { contentHash: args.contentHash } : {}),
    });

    let notified = 0;
    if (args.changed && source.opportunityId) {
      const opportunity = await ctx.db.get(source.opportunityId);
      const changeSummary =
        args.changeSummary ?? "Source content changed on refresh.";
      await ctx.db.insert("opportunitySnapshots", {
        opportunityId: source.opportunityId,
        sourceId: args.sourceId,
        capturedAt: now,
        contentHash: args.contentHash ?? source.contentHash,
        changedFields:
          args.changedFields && args.changedFields.length > 0
            ? args.changedFields
            : [
                {
                  field: "source_content",
                  previous: source.contentHash ? "previous hash" : undefined,
                  current: args.contentHash ? "new hash" : undefined,
                  summary: changeSummary,
                },
              ],
        changeSummary,
      });

      // Fan out to watchers (saved + watchEnabled) and users with active applications.
      const opportunityId = source.opportunityId;
      const watcherRows = opportunityId
        ? await ctx.db
            .query("savedOpportunities")
            .withIndex("by_opportunity_watchers", (q) =>
              q.eq("opportunityId", opportunityId).eq("watchEnabled", true),
            )
            .take(200)
        : [];

      const userIds = new Set<string>(watcherRows.map((r) => r.userId));
      // also include users with applications for this opportunity
      const apps = await ctx.db.query("applications").take(500);
      for (const app of apps) {
        if (String(app.opportunityId) === String(source.opportunityId)) {
          userIds.add(app.userId);
        }
      }

      for (const userId of userIds) {
        // dedupe by source+contentHash per user
        const dedupeKey = `watch:${args.sourceId}:${args.contentHash ?? "changed"}`;
        const existing = await ctx.db
          .query("notifications")
          .withIndex("by_user_created", (q) => q.eq("userId", userId))
          .order("desc")
          .take(100);
        const dup = existing.find(
          (n) => n.type === "source_changed" && n.metadata?.extra === dedupeKey,
        );
        if (dup) continue;
        await ctx.db.insert("notifications", {
          userId,
          type: "source_changed",
          title: `Source updated: ${opportunity?.title ?? "An opportunity"}`,
          body: changeSummary,
          href: opportunity ? `/opportunities/${opportunity.slug}` : "/watch",
          readAt: undefined,
          createdAt: now,
          metadata: {
            opportunityId: source.opportunityId,
            extra: dedupeKey,
          },
        });
        notified += 1;
      }
    }
    return { ok: true as const, nextCheckAt, notified };
  },
});

export const createNotificationInternal = internalMutation({
  args: {
    userId: v.string(),
    type: v.union(
      v.literal("deadline_soon"),
      v.literal("new_match"),
      v.literal("source_changed"),
      v.literal("match_drop_ready"),
      v.literal("onboarding_followup"),
      v.literal("system"),
    ),
    title: v.string(),
    body: v.string(),
    href: v.optional(v.string()),
    dedupeKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    if (args.dedupeKey) {
      const existing = await ctx.db
        .query("notifications")
        .withIndex("by_user_created", (q) => q.eq("userId", args.userId))
        .order("desc")
        .take(100);
      const dup = existing.find(
        (n) => n.type === args.type && n.metadata?.extra === args.dedupeKey,
      );
      if (dup) return { id: dup._id, deduped: true as const };
    }
    const id = await ctx.db.insert("notifications", {
      userId: args.userId,
      type: args.type,
      title: args.title,
      body: args.body,
      href: args.href,
      readAt: undefined,
      createdAt: Date.now(),
      metadata: args.dedupeKey ? { extra: args.dedupeKey } : undefined,
    });
    return { id, deduped: false as const };
  },
});

export const getNotificationById = internalQuery({
  args: { notificationId: v.id("notifications") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.notificationId);
  },
});

export const getNotificationPrefs = internalQuery({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("notificationPreferences")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .unique();
  },
});

export const markNotificationDelivery = internalMutation({
  args: {
    notificationId: v.id("notifications"),
    channel: v.union(v.literal("email"), v.literal("photon")),
    status: v.union(
      v.literal("pending"),
      v.literal("sent"),
      v.literal("skipped"),
      v.literal("failed"),
    ),
    reason: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db.get(args.notificationId);
    if (!row) return { ok: false as const };
    const prev = (row.metadata ?? {}) as Record<string, unknown>;
    const delivery = {
      ...((prev.delivery as Record<string, unknown> | undefined) ?? {}),
    } as Record<string, unknown>;
    delivery[args.channel] = args.status;
    if (args.status === "sent") {
      delivery[args.channel === "email" ? "emailSentAt" : "photonSentAt"] =
        Date.now();
    }
    if (args.reason) {
      delivery[`${args.channel}Reason`] = args.reason;
    }
    await ctx.db.patch(args.notificationId, {
      metadata: { ...prev, delivery },
    });
    return { ok: true as const };
  },
});

export const listNotificationsForDispatch = internalQuery({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const limit = Math.min(Math.max(args.limit ?? 20, 1), 100);
    const cutoff = Date.now() - 2 * 60 * 60 * 1000; // only recent notifications
    const rows = await ctx.db.query("notifications").order("desc").take(200);
    return rows
      .filter((n) => {
        const d = (n.metadata as { delivery?: { email?: string } } | undefined)
          ?.delivery;
        // needs dispatch if no email delivery recorded yet and it's recent
        return !d?.email && n.createdAt >= cutoff;
      })
      .slice(0, limit)
      .map((n) => ({
        _id: n._id,
        userId: n.userId,
        type: n.type,
        title: n.title,
      }));
  },
});
