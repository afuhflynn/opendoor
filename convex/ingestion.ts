import { ConvexError, v } from "convex/values";
import { buildOpportunitySearchText } from "../lib/contracts/opportunity";
import { findDuplicateIndex } from "../lib/research/dedupe";
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import { recomputeAssessmentsForOpportunity } from "./lib/assessments";
import { requireCurrentUserId } from "./lib/auth";
import {
  ingestionJobKind,
  ingestionJobStatus,
  opportunityInsertFields,
} from "./validators";

const sourceEvidence = v.object({
  field: v.string(),
  value: v.string(),
  quote: v.string(),
  sourceUrl: v.string(),
});

// ---------------------------------------------------------------------------
// Client-facing job lifecycle (submit modal live status)
// ---------------------------------------------------------------------------

export const createJob = mutation({
  args: {
    sourceUrl: v.string(),
    kind: v.optional(ingestionJobKind),
  },
  returns: v.id("ingestionJobs"),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const sourceUrl = args.sourceUrl.trim();

    let parsed: URL;
    try {
      parsed = new URL(sourceUrl);
    } catch {
      throw new ConvexError({
        code: "INVALID_INPUT",
        message: "That does not look like a valid URL.",
      });
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new ConvexError({
        code: "INVALID_INPUT",
        message: "Only http and https URLs are supported.",
      });
    }

    const now = Date.now();
    return await ctx.db.insert("ingestionJobs", {
      userId,
      sourceUrl,
      kind: args.kind ?? "url",
      status: "queued",
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const getMine = query({
  args: { jobId: v.id("ingestionJobs") },
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const job = await ctx.db.get(args.jobId);
    if (!job || job.userId !== userId) return null;
    return job;
  },
});

// ---------------------------------------------------------------------------
// Service-facing functions (called by convex/http.ts with x-service-secret)
// ---------------------------------------------------------------------------

export const getJobInternal = internalQuery({
  args: { jobId: v.id("ingestionJobs") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.jobId);
  },
});

/**
 * Service-created job (secret-guarded HTTP only). Used by system-driven
 * ingestion such as curated search discovery and by live smoke tests;
 * user submissions go through the authed `createJob` mutation.
 */
export const createJobForService = internalMutation({
  args: {
    sourceUrl: v.string(),
    kind: v.optional(ingestionJobKind),
    userId: v.optional(v.string()),
  },
  returns: v.id("ingestionJobs"),
  handler: async (ctx, args) => {
    const now = Date.now();
    return await ctx.db.insert("ingestionJobs", {
      userId: args.userId,
      sourceUrl: args.sourceUrl,
      kind: args.kind ?? "url",
      status: "queued",
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const updateJob = internalMutation({
  args: {
    jobId: v.id("ingestionJobs"),
    status: ingestionJobStatus,
    error: v.optional(v.string()),
    opportunityId: v.optional(v.id("opportunities")),
    inngestRunId: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const job = await ctx.db.get(args.jobId);
    if (!job) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Job not found." });
    }
    const { jobId, ...patch } = args;
    await ctx.db.patch(jobId, { ...patch, updatedAt: Date.now() });
    return null;
  },
});

export const findDuplicate = internalQuery({
  args: {
    canonicalUrl: v.string(),
    title: v.string(),
    organization: v.string(),
    deadlineAt: v.optional(v.number()),
  },
  returns: v.object({
    duplicate: v.boolean(),
    opportunityId: v.optional(v.id("opportunities")),
    reason: v.optional(v.string()),
  }),
  handler: async (ctx, args) => {
    // 1. Exact canonical URL match via sources.
    const source = await ctx.db
      .query("opportunitySources")
      .withIndex("by_canonical_url", (q) =>
        q.eq("canonicalUrl", args.canonicalUrl),
      )
      .first();
    if (source?.opportunityId) {
      return {
        duplicate: true,
        opportunityId: source.opportunityId,
        reason: "canonical-url",
      };
    }

    // 2. Fuzzy title/organization/deadline match across recent opportunities.
    const opportunities = await ctx.db
      .query("opportunities")
      .withIndex("by_status", (q) => q.eq("status", "published"))
      .take(500);
    const index = findDuplicateIndex(
      {
        title: args.title,
        organization: args.organization,
        deadlineAt: args.deadlineAt,
      },
      opportunities.map((item) => ({
        _id: item._id,
        title: item.title,
        organization: item.organization,
        deadlineAt: item.deadlineAt,
      })),
    );
    if (index !== null) {
      return {
        duplicate: true,
        opportunityId: opportunities[index]._id,
        reason: "fuzzy-match",
      };
    }
    return { duplicate: false };
  },
});

export const publish = internalMutation({
  args: {
    jobId: v.id("ingestionJobs"),
    decision: v.union(v.literal("published"), v.literal("needs_review")),
    reasons: v.array(v.string()),
    opportunity: v.object(opportunityInsertFields),
    source: v.object({
      url: v.string(),
      canonicalUrl: v.string(),
      publisherDomain: v.string(),
      title: v.string(),
      contentHash: v.string(),
      extractedMarkdown: v.optional(v.string()),
      evidence: v.array(sourceEvidence),
    }),
  },
  returns: v.id("opportunities"),
  handler: async (ctx, args) => {
    const job = await ctx.db.get(args.jobId);
    if (!job) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Job not found." });
    }

    const now = Date.now();
    const opp = args.opportunity;

    // Guarantee a unique slug even when two pages share a title.
    let slug = opp.slug;
    const slugOwner = await ctx.db
      .query("opportunities")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (slugOwner) {
      slug = `${opp.slug}-${args.jobId.slice(-6).toLowerCase()}`;
    }

    const status = args.decision;
    const verificationStatus =
      args.decision === "published" ? "verified" : "needs_review";

    const searchText = buildOpportunitySearchText({
      title: opp.title,
      organization: opp.organization,
      summary: opp.summary,
      fieldsOfStudy: opp.fieldsOfStudy,
      countries: opp.countries,
    });

    const opportunityId = await ctx.db.insert("opportunities", {
      ...opp,
      slug,
      status,
      verificationStatus,
      lastVerifiedAt: now,
      discoveredAt: now,
      updatedAt: now,
      isDemo: false,
      searchText,
    });

    const sourceId = await ctx.db.insert("opportunitySources", {
      opportunityId,
      url: args.source.url,
      canonicalUrl: args.source.canonicalUrl,
      sourceType: "official",
      publisherDomain: args.source.publisherDomain,
      title: args.source.title,
      contentHash: args.source.contentHash,
      extractedMarkdown: args.source.extractedMarkdown,
      evidence: args.source.evidence,
      capturedAt: now,
      lastCheckedAt: now,
      checkIntervalHours: 24,
      verificationStatus,
    });

    await ctx.db.patch(opportunityId, { sourceId });

    await ctx.db.insert("opportunitySnapshots", {
      opportunityId,
      sourceId,
      capturedAt: now,
      contentHash: args.source.contentHash,
      changedFields: [],
      changeSummary: "Initial ingestion from submitted URL.",
    });

    if (status === "published") {
      await recomputeAssessmentsForOpportunity(ctx, opportunityId, now);
    }

    await ctx.db.patch(args.jobId, {
      status: args.decision,
      opportunityId,
      error:
        args.reasons.length > 0
          ? args.reasons.join(" | ").slice(0, 2000)
          : undefined,
      updatedAt: now,
    });

    return opportunityId;
  },
});

/** Mark a job failed with a safe message (used after retries are exhausted). */
export const failJob = internalMutation({
  args: { jobId: v.id("ingestionJobs"), error: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const job = await ctx.db.get(args.jobId);
    if (!job) return null;
    await ctx.db.patch(args.jobId, {
      status: "failed",
      error: args.error.slice(0, 2000),
      updatedAt: Date.now(),
    });
    return null;
  },
});
