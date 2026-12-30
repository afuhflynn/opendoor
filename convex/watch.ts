import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import { buildOpportunitySearchText } from "../lib/contracts/opportunity";
import { classifyChanges, diffOpportunity } from "../lib/research/diff";
import { inspectHttpUrl } from "../lib/research/ssrf";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalMutation,
  internalQuery,
  type MutationCtx,
  mutation,
  type QueryCtx,
  query,
} from "./_generated/server";
import { authComponent } from "./auth";
import { recomputeAssessmentsForOpportunity } from "./lib/assessments";
import { getCurrentUserId, requireCurrentUserId } from "./lib/auth";
import {
  enqueueNotification,
  fail,
  HOUR_MS,
  limitAction,
  opportunityRecipients,
  trackedOpportunityIds,
} from "./lib/notify";
import { opportunityUpdateFields } from "./validators";

async function reviewerAllowed(ctx: QueryCtx | MutationCtx) {
  if (process.env.NODE_ENV === "test") {
    const identity = await ctx.auth.getUserIdentity();
    if (identity) {
      const list = (process.env.REVIEWER_EMAILS ?? "")
        .split(",")
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean);
      return (
        list.length === 0 ||
        list.includes(String(identity.email ?? "").toLowerCase())
      );
    }
    return false;
  }
  const user = await authComponent.safeGetAuthUser(ctx);
  if (!user?.emailVerified) return false;
  const list = (process.env.REVIEWER_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return (
    list.length === 0 || list.includes(String(user.email ?? "").toLowerCase())
  );
}

async function sourceFor(
  ctx: QueryCtx | MutationCtx,
  opportunity: Doc<"opportunities">,
) {
  if (opportunity.sourceId) {
    const source = await ctx.db.get(opportunity.sourceId);
    if (source) return source;
  }
  return await ctx.db
    .query("opportunitySources")
    .withIndex("by_opportunity", (q) => q.eq("opportunityId", opportunity._id))
    .first();
}

async function intervalFor(
  ctx: QueryCtx | MutationCtx,
  source: Doc<"opportunitySources">,
) {
  if (!source.opportunityId) return null;
  const recipients = await opportunityRecipients(
    ctx,
    source.opportunityId,
    "watch",
  );
  if (recipients.size === 0) return null;
  const saved = await ctx.db
    .query("savedOpportunities")
    .withIndex("by_opportunity_watchers", (q) =>
      q.eq("opportunityId", source.opportunityId as Id<"opportunities">),
    )
    .collect();
  if (saved.some((row) => row.watchEnabled && row.watchCadence === "daily")) {
    return 24;
  }
  const hasApplication = Array.from(recipients.values()).some(
    (r) => r.applicationId,
  );
  if (hasApplication) return 24;
  if (saved.length > 0 && saved.every((row) => row.watchCadence === "weekly")) {
    return 168;
  }
  return Math.max(6, source.checkIntervalHours || 24);
}

export const selectDue = internalQuery({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const page = await ctx.db
      .query("opportunitySources")
      .paginate(args.paginationOpts);
    const now = Date.now();
    const sources: { sourceId: Id<"opportunitySources">; domain: string }[] =
      [];
    for (const source of page.page) {
      if (!source.opportunityId) continue;
      if (source.watchLockUntil && source.watchLockUntil > now) continue;
      if (source.nextCheckAt && source.nextCheckAt > now) continue;
      const opportunity = await ctx.db.get(source.opportunityId);
      if (!opportunity || opportunity.status === "archived") continue;
      if ((await intervalFor(ctx, source)) !== null)
        sources.push({ sourceId: source._id, domain: source.publisherDomain });
    }
    return { sources, cursor: page.continueCursor, isDone: page.isDone };
  },
});

export const requestCheck = mutation({
  args: { opportunityId: v.optional(v.id("opportunities")) },
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const tracked = await trackedOpportunityIds(ctx, userId);
    if (args.opportunityId && !tracked.has(args.opportunityId)) {
      fail(
        "FORBIDDEN",
        "Save or apply to this opportunity before checking it.",
      );
    }
    await limitAction(ctx, userId, "watch-check", 10, HOUR_MS);
    const ids = args.opportunityId ? [args.opportunityId] : Array.from(tracked);
    const sources: { sourceId: Id<"opportunitySources">; domain: string }[] =
      [];
    const now = Date.now();
    let skipped = 0;
    for (const id of ids) {
      const opportunity = await ctx.db.get(id);
      if (!opportunity || opportunity.status === "archived") continue;
      const source = await sourceFor(ctx, opportunity);
      if (!source) {
        skipped++;
        continue;
      }
      if (
        sources.length >= 20 ||
        (source.watchLockUntil ?? 0) > now ||
        (source.lastCheckedAt !== undefined &&
          now - source.lastCheckedAt < 60_000)
      ) {
        skipped++;
        continue;
      }
      sources.push({ sourceId: source._id, domain: source.publisherDomain });
    }
    return { sources, skipped };
  },
});

export const claim = internalMutation({
  args: { sourceId: v.id("opportunitySources") },
  handler: async (ctx, args) => {
    const source = await ctx.db.get(args.sourceId);
    if (!source?.opportunityId) return null;
    const opportunity = await ctx.db.get(source.opportunityId);
    if (!opportunity || opportunity.status === "archived") return null;
    const now = Date.now();
    if ((source.watchLockUntil ?? 0) > now) return null;
    await ctx.db.patch(source._id, { watchLockUntil: now + 10 * 60_000 });
    return {
      sourceId: source._id,
      opportunityId: opportunity._id,
      url: source.url,
      domain: source.publisherDomain,
      contentHash: source.contentHash,
      previousMarkdown: source.extractedMarkdown ?? "",
    };
  },
});

export const recordFailure = internalMutation({
  args: {
    sourceId: v.id("opportunitySources"),
    message: v.string(),
  },
  handler: async (ctx, args) => {
    const source = await ctx.db.get(args.sourceId);
    if (!source) return null;
    await ctx.db.patch(source._id, {
      watchLockUntil: undefined,
      lastCheckError: args.message.slice(0, 300),
      nextCheckAt: Date.now() + 6 * HOUR_MS,
    });
    return null;
  },
});

async function applyPatch(
  ctx: MutationCtx,
  opportunity: Doc<"opportunities">,
  patch: Partial<Doc<"opportunities">>,
  now: number,
) {
  const merged = { ...opportunity, ...patch };
  await ctx.db.patch(opportunity._id, {
    ...patch,
    updatedAt: now,
    lastVerifiedAt: now,
    searchText: buildOpportunitySearchText(merged),
  });
  await recomputeAssessmentsForOpportunity(ctx, opportunity._id, now);
}

async function notifyWatchers(
  ctx: MutationCtx,
  snapshotId: Id<"opportunitySnapshots">,
) {
  const snapshot = await ctx.db.get(snapshotId);
  if (!snapshot || snapshot.notifiedAt) return [];
  const opportunity = await ctx.db.get(snapshot.opportunityId);
  if (!opportunity) return [];
  const important = snapshot.changedFields.filter(
    (c) => !["summary", "description", "instructions"].includes(c.field),
  );
  const recipients = await opportunityRecipients(ctx, opportunity._id, "watch");
  const ids: Id<"notificationDeliveries">[] = [];
  for (const [userId, info] of Array.from(recipients.entries())) {
    const result = await enqueueNotification(ctx, {
      userId,
      key: `source-change:${snapshot._id}`,
      type: "source_changed",
      title: `${opportunity.title} has changed`,
      body: important
        .map((c) => c.summary)
        .join(" ")
        .slice(0, 1500),
      href: `/watch#${opportunity._id}`,
      metadata: { opportunityId: opportunity._id, ...info },
      items: important.slice(0, 8).map((c) => ({
        title: c.field,
        detail: `${c.previous ?? "Not stated"} → ${c.current ?? "Not stated"}`,
        href: `/watch#${opportunity._id}`,
      })),
    });
    if (result.deliveryId && result.created) ids.push(result.deliveryId);
  }
  await ctx.db.patch(snapshot._id, { notifiedAt: Date.now() });
  return ids;
}

export const record = internalMutation({
  args: {
    sourceId: v.id("opportunitySources"),
    previousContentHash: v.string(),
    contentHash: v.string(),
    markdown: v.optional(v.string()),
    changes: v.optional(v.object(opportunityUpdateFields)),
    ambiguities: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    const source = await ctx.db.get(args.sourceId);
    if (!source?.opportunityId)
      return { state: "missing" as const, deliveryIds: [] };
    const opportunity = await ctx.db.get(source.opportunityId);
    if (!opportunity) return { state: "missing" as const, deliveryIds: [] };
    const now = Date.now();
    if (source.contentHash !== args.previousContentHash) {
      await ctx.db.patch(source._id, { watchLockUntil: undefined });
      return { state: "stale" as const, deliveryIds: [] };
    }
    const interval =
      (await intervalFor(ctx, source)) ?? source.checkIntervalHours;
    const checked = {
      lastCheckedAt: now,
      nextCheckAt: now + interval * HOUR_MS,
      watchLockUntil: undefined,
      lastCheckError: undefined,
    };
    if (args.contentHash === source.contentHash) {
      await ctx.db.patch(source._id, checked);
      return { state: "unchanged" as const, deliveryIds: [] };
    }
    if (opportunity.status === "archived") {
      await ctx.db.patch(source._id, { watchLockUntil: undefined });
      return { state: "missing" as const, deliveryIds: [] };
    }

    const incoming = { ...(args.changes ?? {}) } as Record<string, unknown>;
    // Only content fields are compared; diffOpportunity enforces the allowlist.
    const ambiguities = [...(args.ambiguities ?? [])].map((a) =>
      a.slice(0, 300),
    );
    if (typeof incoming.applicationUrl === "string") {
      if (!inspectHttpUrl(incoming.applicationUrl).ok) {
        delete incoming.applicationUrl;
        ambiguities.push("The source contains an unsafe application link.");
      }
    }
    if (
      incoming.status !== undefined &&
      !["published", "closed"].includes(String(incoming.status))
    ) {
      delete incoming.status;
    }
    const { changes, patch } = diffOpportunity(
      opportunity as unknown as Record<string, unknown>,
      incoming,
    );
    const updatedSource = {
      ...checked,
      contentHash: args.contentHash,
      ...(args.markdown !== undefined
        ? { extractedMarkdown: args.markdown.slice(0, 50_000) }
        : {}),
      capturedAt: now,
    };
    if (changes.length === 0 && ambiguities.length === 0) {
      await ctx.db.patch(source._id, updatedSource);
      return { state: "no_structured_change" as const, deliveryIds: [] };
    }
    const result = classifyChanges(changes, ambiguities);
    // Don't publish or notify about an opportunity still awaiting its first review.
    const pending = await ctx.db
      .query("opportunitySnapshots")
      .withIndex("by_opportunity_captured", (q) =>
        q.eq("opportunityId", opportunity._id),
      )
      .order("desc")
      .take(50);
    const previousPending = pending.filter((s) => s.reviewStatus === "pending");
    const originalStatus =
      previousPending[previousPending.length - 1]?.previousOpportunityStatus ??
      opportunity.status;
    for (const old of previousPending) {
      await ctx.db.patch(old._id, {
        reviewStatus: "rejected",
        reviewReasons: [
          ...(old.reviewReasons ?? []),
          "Superseded by a newer change on the source page.",
        ],
      });
    }

    let classification = result.classification;
    const reasons = [...result.reasons];
    if (originalStatus === "needs_review" && classification !== "minor") {
      classification = "needs_review";
      reasons.push("This opportunity is already awaiting review.");
    }
    // A newer minor change must not discard an earlier pending important change.
    let storedPatch = patch as Partial<Doc<"opportunities">>;
    let storedChanges = changes;
    if (previousPending.length > 0) {
      // Recompute against the canonical opportunity, which still holds old values.
      // Carry forward any fields that the new extraction did not mention.
      const olderPatch = (previousPending[0].proposedChanges ?? {}) as Record<
        string,
        unknown
      >;
      const combined = { ...olderPatch, ...incoming };
      const merged = diffOpportunity(
        opportunity as unknown as Record<string, unknown>,
        combined,
      );
      storedPatch = merged.patch as Partial<Doc<"opportunities">>;
      storedChanges = merged.changes;
      const reclassified = classifyChanges(storedChanges, reasons);
      classification = reclassified.classification;
      reasons.splice(0, reasons.length, ...reclassified.reasons);
    }

    const summary =
      classification === "needs_review" && storedChanges.length === 0
        ? "The source changed, but the new details could not be read reliably."
        : storedChanges
            .map((c) => c.summary)
            .join(" ")
            .slice(0, 1500);
    if (storedChanges.length === 0 && classification === "needs_review") {
      storedChanges = [
        {
          field: "source",
          summary,
        },
      ];
    }
    const snapshotId = await ctx.db.insert("opportunitySnapshots", {
      opportunityId: opportunity._id,
      sourceId: source._id,
      capturedAt: now,
      contentHash: args.contentHash,
      previousContentHash: source.contentHash,
      sourceUrl: source.url,
      changedFields: storedChanges,
      changeSummary: summary,
      classification,
      ...(classification === "needs_review"
        ? {
            reviewStatus: "pending" as const,
            reviewReasons: reasons.slice(0, 20),
            proposedChanges: storedPatch as never,
            previousOpportunityStatus: originalStatus,
          }
        : {}),
    });
    await ctx.db.patch(source._id, {
      ...updatedSource,
      lastChangedAt: now,
      ...(classification === "needs_review"
        ? { verificationStatus: "needs_review" as const }
        : {}),
    });

    let deliveryIds: Id<"notificationDeliveries">[] = [];
    if (classification === "needs_review") {
      await ctx.db.patch(opportunity._id, {
        status: "needs_review",
        verificationStatus: "needs_review",
        updatedAt: now,
      });
    } else {
      await applyPatch(ctx, opportunity, storedPatch, now);
      if (classification === "meaningful") {
        deliveryIds = await notifyWatchers(ctx, snapshotId);
      }
    }
    return { state: classification, snapshotId, deliveryIds };
  },
});

export async function resolvePendingWatch(
  ctx: MutationCtx,
  opportunity: Doc<"opportunities">,
  decision: "approved" | "rejected",
) {
  const snapshots = await ctx.db
    .query("opportunitySnapshots")
    .withIndex("by_opportunity_captured", (q) =>
      q.eq("opportunityId", opportunity._id),
    )
    .order("desc")
    .take(50);
  const pending = snapshots.find((s) => s.reviewStatus === "pending");
  if (!pending) return false;
  const now = Date.now();
  const previousStatus = pending.previousOpportunityStatus ?? "published";
  const proposed = { ...(pending.proposedChanges ?? {}) };
  if (decision === "approved") {
    const status =
      previousStatus === "needs_review"
        ? "published"
        : proposed.status === "closed"
          ? "closed"
          : proposed.status === "published"
            ? "published"
            : previousStatus;
    await applyPatch(
      ctx,
      opportunity,
      {
        ...proposed,
        status: proposed.status === "closed" ? "closed" : status,
        verificationStatus: "verified",
      },
      now,
    );
  } else {
    await ctx.db.patch(opportunity._id, {
      status: previousStatus,
      verificationStatus:
        previousStatus === "needs_review" ? "needs_review" : "verified",
      updatedAt: now,
    });
  }
  await ctx.db.patch(pending._id, { reviewStatus: decision });
  const source = await ctx.db.get(pending.sourceId);
  if (source) {
    await ctx.db.patch(source._id, {
      verificationStatus:
        decision === "rejected" && previousStatus === "needs_review"
          ? "needs_review"
          : "verified",
    });
  }
  if (
    decision === "approved" &&
    pending.changedFields.some(
      (c) =>
        !["summary", "description", "instructions", "source"].includes(c.field),
    )
  ) {
    await notifyWatchers(ctx, pending._id);
    // The dispatcher sweeps pending deliveries; no external call is made in a mutation.
  }
  return true;
}

export const reviewChange = mutation({
  args: {
    snapshotId: v.id("opportunitySnapshots"),
    decision: v.union(v.literal("approved"), v.literal("rejected")),
  },
  handler: async (ctx, args) => {
    await requireCurrentUserId(ctx);
    if (!(await reviewerAllowed(ctx))) {
      fail("FORBIDDEN", "Only reviewers can resolve this change.");
    }
    const snapshot = await ctx.db.get(args.snapshotId);
    if (!snapshot || snapshot.reviewStatus !== "pending") {
      fail("NOT_FOUND", "This change is no longer awaiting review.");
    }
    const opportunity = await ctx.db.get(snapshot.opportunityId);
    if (!opportunity) fail("NOT_FOUND", "Opportunity not found.");
    await resolvePendingWatch(ctx, opportunity, args.decision);
    return null;
  },
});

export const overview = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId)
      return { signedIn: false, isReviewer: false, items: [], timeline: [] };
    const ids = await trackedOpportunityIds(ctx, userId);
    const items = [];
    const timeline = [];
    for (const id of Array.from(ids)) {
      const opportunity = await ctx.db.get(id);
      if (!opportunity || opportunity.status === "archived") continue;
      const source = await sourceFor(ctx, opportunity);
      const saved = await ctx.db
        .query("savedOpportunities")
        .withIndex("by_user_opportunity", (q) =>
          q.eq("userId", userId).eq("opportunityId", id),
        )
        .unique();
      items.push({
        opportunityId: id,
        title: opportunity.title,
        organization: opportunity.organization,
        slug: opportunity.slug,
        status: opportunity.status,
        deadlineAt: opportunity.deadlineAt ?? null,
        sourceUrl: source?.url ?? null,
        lastCheckedAt: source?.lastCheckedAt ?? null,
        lastCheckError: source?.lastCheckError ?? null,
        checking: Boolean(
          source?.watchLockUntil && source.watchLockUntil > Date.now(),
        ),
        watchEnabled: saved?.watchEnabled ?? false,
        watchCadence: saved?.watchCadence ?? null,
        saved: Boolean(saved),
      });
      const snapshots = await ctx.db
        .query("opportunitySnapshots")
        .withIndex("by_opportunity_captured", (q) => q.eq("opportunityId", id))
        .order("desc")
        .take(10);
      for (const snapshot of snapshots) {
        // The timeline records subsequent changes, not the original ingestion.
        if (!snapshot.classification && snapshot.changedFields.length === 0) {
          continue;
        }
        timeline.push({
          id: snapshot._id,
          opportunityId: id,
          title: opportunity.title,
          capturedAt: snapshot.capturedAt,
          summary: snapshot.changeSummary,
          changedFields: snapshot.changedFields,
          classification: snapshot.classification ?? null,
          reviewStatus: snapshot.reviewStatus ?? null,
          reviewReasons: snapshot.reviewReasons ?? [],
          sourceUrl: snapshot.sourceUrl ?? source?.url ?? null,
        });
      }
    }
    timeline.sort((a, b) => b.capturedAt - a.capturedAt);
    return {
      signedIn: true,
      isReviewer: await reviewerAllowed(ctx),
      items,
      timeline: timeline.slice(0, 100),
    };
  },
});
