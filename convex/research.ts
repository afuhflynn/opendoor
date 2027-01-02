import { ConvexError, v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { internalMutation, mutation, query } from "./_generated/server";
import { getCurrentUserId, requireCurrentUserId } from "./lib/auth";
import { enforceRateLimit } from "./lib/rateLimit";
import {
  aiRunOutcome,
  eligibilityStatus,
  researchMessagePart,
  researchRole,
} from "./validators";

/**
 * Research budget counters (BUILD_PLAN §10.5).
 *
 * One row per (key, period-bucket). Period buckets are UTC date strings so
 * counters reset naturally without cron cleanup:
 *   day   -> "day:2026-12-30"
 *   month -> "month:2026-12"
 */

export const DAILY_CAP = 1000;
export const MONTHLY_CAP = 20_000;

function dayBucket(now: number): string {
  return `day:${new Date(now).toISOString().slice(0, 10)}`;
}

function monthBucket(now: number): string {
  return `month:${new Date(now).toISOString().slice(0, 7)}`;
}

export function periodBucket(period: "day" | "month", now = Date.now()) {
  return period === "day" ? dayBucket(now) : monthBucket(now);
}

export function capFor(period: "day" | "month"): number {
  return period === "day" ? DAILY_CAP : MONTHLY_CAP;
}

export const getQuota = query({
  args: {
    key: v.string(),
    period: v.union(v.literal("day"), v.literal("month")),
  },
  returns: v.object({
    key: v.string(),
    period: v.string(),
    count: v.number(),
    cap: v.number(),
    remaining: v.number(),
  }),
  handler: async (ctx, args) => {
    const bucket = periodBucket(args.period);
    const row = await ctx.db
      .query("researchQuota")
      .withIndex("by_key_period", (q) =>
        q.eq("key", args.key).eq("period", bucket),
      )
      .unique();
    const cap = capFor(args.period);
    const count = row?.count ?? 0;
    return {
      key: args.key,
      period: bucket,
      count,
      cap,
      remaining: Math.max(0, cap - count),
    };
  },
});

async function bumpQuota(
  ctx: MutationCtx,
  key: string,
  period: "day" | "month",
  cost: number,
) {
  const trimmedKey = key.trim();
  if (!trimmedKey) {
    throw new ConvexError({
      code: "INVALID_INPUT",
      message: "Quota key is required.",
    });
  }
  const safeCost = Math.max(1, Math.trunc(cost));
  const bucket = periodBucket(period);
  const cap = capFor(period);
  const existing = await ctx.db
    .query("researchQuota")
    .withIndex("by_key_period", (q) =>
      q.eq("key", trimmedKey).eq("period", bucket),
    )
    .unique();

  const current = existing?.count ?? 0;
  const next = current + safeCost;
  if (next > cap) {
    throw new ConvexError({
      code: "RATE_LIMITED",
      message: `Research budget exhausted for ${period}.`,
      retryAfter: period === "day" ? 3600 : 86_400,
    });
  }

  const now = Date.now();
  if (existing) {
    await ctx.db.patch(existing._id, { count: next, updatedAt: now });
  } else {
    await ctx.db.insert("researchQuota", {
      key: trimmedKey,
      period: bucket,
      count: next,
      updatedAt: now,
    });
  }
  return { count: next, cap, remaining: Math.max(0, cap - next) };
}

/** Internal: increment a quota counter, enforcing the cap. */
export const consumeQuota = internalMutation({
  args: {
    key: v.string(),
    period: v.union(v.literal("day"), v.literal("month")),
    cost: v.number(),
  },
  returns: v.object({
    count: v.number(),
    cap: v.number(),
    remaining: v.number(),
  }),
  handler: async (ctx, args) => {
    return await bumpQuota(ctx, args.key, args.period, args.cost);
  },
});

/** Authenticated per-user budget consumption (e.g. webResearch tool). */
export const consumeMyQuota = mutation({
  args: {
    period: v.union(v.literal("day"), v.literal("month")),
    cost: v.number(),
  },
  returns: v.object({
    count: v.number(),
    cap: v.number(),
    remaining: v.number(),
  }),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    return await bumpQuota(ctx, userId, args.period, args.cost);
  },
});

// ---------------------------------------------------------------------------
// Research Copilot threads & messages (BUILD_PLAN §5.3)
// ---------------------------------------------------------------------------

const DEFAULT_THREAD_TITLE = "New research";
const MAX_THREAD_TITLE = 160;
const MAX_PREVIEW_CHARS = 140;
const MAX_SYNC_MESSAGES = 100;
const MAX_SYNC_PAYLOAD_CHARS = 220_000;

const persistedMessageInput = v.object({
  clientId: v.string(),
  role: researchRole,
  parts: v.array(researchMessagePart),
});

const persistedMessageDoc = v.object({
  _id: v.id("researchMessages"),
  clientId: v.optional(v.string()),
  role: researchRole,
  parts: v.array(researchMessagePart),
  createdAt: v.number(),
});

const threadSummaryValidator = v.object({
  _id: v.id("researchThreads"),
  title: v.string(),
  lastMessagePreview: v.string(),
  createdAt: v.number(),
  updatedAt: v.number(),
});

function stripControlCharacters(value: string): string {
  return Array.from(value)
    .map((char) => {
      const code = char.charCodeAt(0);
      return code < 32 || code === 127 ? " " : char;
    })
    .join("");
}

function sanitizeTitle(value: string): string {
  const cleaned = stripControlCharacters(value).replace(/\s+/g, " ").trim();
  if (!cleaned) return DEFAULT_THREAD_TITLE;
  return cleaned.slice(0, MAX_THREAD_TITLE);
}

function textFromParts(parts: Array<{ type: string; text?: string }>): string {
  return parts
    .filter((part) => part.type === "text" && typeof part.text === "string")
    .map((part) => part.text ?? "")
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function deriveTitleFromText(text: string): string {
  const cleaned = text
    .replace(/[`*_>#]+/g, " ")
    .replace(/[[\]()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return DEFAULT_THREAD_TITLE;
  const short =
    cleaned.length > 60 ? `${cleaned.slice(0, 57).trimEnd()}…` : cleaned;
  return sanitizeTitle(short);
}

function isDefaultTitle(title: string): boolean {
  return !title.trim() || title === DEFAULT_THREAD_TITLE;
}

function previewFromText(text: string): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return "";
  return cleaned.length > MAX_PREVIEW_CHARS
    ? `${cleaned.slice(0, MAX_PREVIEW_CHARS - 1).trimEnd()}…`
    : cleaned;
}

function lastTextFromMessages(
  messages: Array<{
    role: string;
    parts: Array<{ type: string; text?: string }>;
  }>,
): string {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const text = textFromParts(messages[i].parts);
    if (text) return text;
  }
  return "";
}

function firstUserText(
  messages: Array<{
    role: string;
    parts: Array<{ type: string; text?: string }>;
  }>,
): string {
  for (const message of messages) {
    if (message.role !== "user") continue;
    const text = textFromParts(message.parts);
    if (text) return text;
  }
  return "";
}

async function requireOwnedThread(
  ctx: MutationCtx,
  threadId: Id<"researchThreads">,
  userId: string,
) {
  const thread = await ctx.db.get(threadId);
  if (!thread || thread.userId !== userId) {
    throw new ConvexError({
      code: "NOT_FOUND",
      message: "Research thread not found.",
    });
  }
  return thread;
}

export const createThread = mutation({
  args: { title: v.optional(v.string()) },
  returns: v.id("researchThreads"),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const title = sanitizeTitle(args.title ?? DEFAULT_THREAD_TITLE);
    const now = Date.now();
    return await ctx.db.insert("researchThreads", {
      userId,
      title,
      lastMessagePreview: "",
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const listThreads = query({
  args: { limit: v.optional(v.number()) },
  returns: v.array(
    v.object({
      _id: v.id("researchThreads"),
      title: v.string(),
      lastMessagePreview: v.string(),
      updatedAt: v.number(),
    }),
  ),
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return [];
    const limit = Math.min(Math.max(Math.trunc(args.limit ?? 50), 1), 100);
    const threads = await ctx.db
      .query("researchThreads")
      .withIndex("by_user_updated", (q) => q.eq("userId", userId))
      .order("desc")
      .take(limit);
    return threads.map((thread) => ({
      _id: thread._id,
      title: thread.title,
      lastMessagePreview: thread.lastMessagePreview,
      updatedAt: thread.updatedAt,
    }));
  },
});

export const getThread = query({
  args: { threadId: v.id("researchThreads") },
  returns: v.union(
    v.object({
      thread: threadSummaryValidator,
      messages: v.array(persistedMessageDoc),
    }),
    v.null(),
  ),
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return null;
    const thread = await ctx.db.get(args.threadId);
    if (!thread || thread.userId !== userId) return null;
    const messages = await ctx.db
      .query("researchMessages")
      .withIndex("by_thread_created", (q) => q.eq("threadId", args.threadId))
      .order("asc")
      .take(500);
    return {
      thread: {
        _id: thread._id,
        title: thread.title,
        lastMessagePreview: thread.lastMessagePreview,
        createdAt: thread.createdAt,
        updatedAt: thread.updatedAt,
      },
      messages: messages.map((message) => ({
        _id: message._id,
        ...(message.clientId !== undefined
          ? { clientId: message.clientId }
          : {}),
        role: message.role,
        parts: message.parts,
        createdAt: message.createdAt,
      })),
    };
  },
});

export const renameThread = mutation({
  args: { threadId: v.id("researchThreads"), title: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    await requireOwnedThread(ctx, args.threadId, userId);
    const title = sanitizeTitle(args.title);
    if (!title) {
      throw new ConvexError({
        code: "INVALID_INPUT",
        message: "Thread title is required.",
      });
    }
    await ctx.db.patch(args.threadId, { title, updatedAt: Date.now() });
    return null;
  },
});

export const deleteThread = mutation({
  args: { threadId: v.id("researchThreads") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    await requireOwnedThread(ctx, args.threadId, userId);
    const messages = await ctx.db
      .query("researchMessages")
      .withIndex("by_thread_created", (q) => q.eq("threadId", args.threadId))
      .collect();
    for (const message of messages) {
      await ctx.db.delete(message._id);
    }
    await ctx.db.delete(args.threadId);
    return null;
  },
});

/**
 * Persist the latest user turn before streaming so the prompt survives a
 * failed/interrupted generation. Idempotent per (threadId, clientId).
 */
export const persistUserTurn = mutation({
  args: {
    threadId: v.id("researchThreads"),
    message: persistedMessageInput,
  },
  returns: v.object({
    messageId: v.id("researchMessages"),
    created: v.boolean(),
  }),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    await enforceRateLimit(ctx, "researchWrite", userId);
    const thread = await requireOwnedThread(ctx, args.threadId, userId);

    if (args.message.role !== "user") {
      throw new ConvexError({
        code: "INVALID_INPUT",
        message: "Only user messages can be persisted as a user turn.",
      });
    }

    const existing = await ctx.db
      .query("researchMessages")
      .withIndex("by_thread_client", (q) =>
        q.eq("threadId", args.threadId).eq("clientId", args.message.clientId),
      )
      .unique();
    if (existing) {
      return { messageId: existing._id, created: false };
    }

    const latest = await ctx.db
      .query("researchMessages")
      .withIndex("by_thread_created", (q) => q.eq("threadId", args.threadId))
      .order("desc")
      .first();
    const now = Date.now();
    const createdAt = Math.max(now, (latest?.createdAt ?? 0) + 1);
    const messageId = await ctx.db.insert("researchMessages", {
      threadId: args.threadId,
      userId,
      clientId: args.message.clientId,
      role: "user",
      parts: args.message.parts,
      createdAt,
    });

    const text = textFromParts(args.message.parts);
    const nextTitle = isDefaultTitle(thread.title)
      ? deriveTitleFromText(text)
      : thread.title;
    await ctx.db.patch(args.threadId, {
      title: nextTitle,
      lastMessagePreview: previewFromText(text) || thread.lastMessagePreview,
      updatedAt: now,
    });

    return { messageId, created: true };
  },
});

/**
 * Upsert a full UI transcript by client message id. Used in the chat stream
 * `onEnd` callback; handles new messages and approval/continuation updates
 * without duplicating history.
 */
export const syncThreadMessages = mutation({
  args: {
    threadId: v.id("researchThreads"),
    messages: v.array(persistedMessageInput),
  },
  returns: v.object({
    inserted: v.number(),
    updated: v.number(),
    title: v.string(),
  }),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    await enforceRateLimit(ctx, "researchWrite", userId);
    const thread = await requireOwnedThread(ctx, args.threadId, userId);

    if (args.messages.length > MAX_SYNC_MESSAGES) {
      throw new ConvexError({
        code: "INVALID_INPUT",
        message: "Too many messages to sync at once.",
      });
    }
    if (JSON.stringify(args.messages).length > MAX_SYNC_PAYLOAD_CHARS) {
      throw new ConvexError({
        code: "INVALID_INPUT",
        message: "Message payload is too large.",
      });
    }

    const existingRows = await ctx.db
      .query("researchMessages")
      .withIndex("by_thread_created", (q) => q.eq("threadId", args.threadId))
      .order("asc")
      .collect();
    const byClientId = new Map(
      existingRows
        .filter((row) => row.clientId !== undefined)
        .map((row) => [row.clientId as string, row]),
    );
    let nextCreatedAt = Math.max(
      Date.now(),
      existingRows.reduce((max, row) => Math.max(max, row.createdAt), 0) + 1,
    );

    let inserted = 0;
    let updated = 0;
    for (const message of args.messages) {
      const existing = byClientId.get(message.clientId);
      if (existing) {
        const sameParts =
          JSON.stringify(existing.parts) === JSON.stringify(message.parts);
        if (existing.role !== message.role || !sameParts) {
          await ctx.db.patch(existing._id, {
            role: message.role,
            parts: message.parts,
          });
          updated += 1;
        }
        continue;
      }
      await ctx.db.insert("researchMessages", {
        threadId: args.threadId,
        userId,
        clientId: message.clientId,
        role: message.role,
        parts: message.parts,
        createdAt: nextCreatedAt,
      });
      nextCreatedAt += 1;
      inserted += 1;
    }

    const nextTitle = isDefaultTitle(thread.title)
      ? deriveTitleFromText(firstUserText(args.messages))
      : thread.title;
    const preview = previewFromText(lastTextFromMessages(args.messages));
    const now = Date.now();
    const titleChanged = nextTitle !== thread.title;
    const previewChanged =
      preview.length > 0 && preview !== thread.lastMessagePreview;
    if (inserted > 0 || updated > 0 || titleChanged || previewChanged) {
      await ctx.db.patch(args.threadId, {
        title: nextTitle,
        ...(preview.length > 0 ? { lastMessagePreview: preview } : {}),
        updatedAt: now,
      });
    }

    return { inserted, updated, title: nextTitle };
  },
});

export const recordAiRun = mutation({
  args: {
    task: v.string(),
    model: v.string(),
    provider: v.string(),
    promptTokens: v.optional(v.number()),
    completionTokens: v.optional(v.number()),
    latencyMs: v.optional(v.number()),
    outcome: aiRunOutcome,
  },
  returns: v.id("aiRuns"),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    return await ctx.db.insert("aiRuns", {
      userId,
      task: args.task.trim().slice(0, 60) || "chat",
      model: args.model.trim().slice(0, 160) || "unknown",
      provider: args.provider.trim().slice(0, 60) || "openrouter",
      promptTokens:
        args.promptTokens !== undefined
          ? Math.max(0, Math.trunc(args.promptTokens))
          : undefined,
      completionTokens:
        args.completionTokens !== undefined
          ? Math.max(0, Math.trunc(args.completionTokens))
          : undefined,
      latencyMs:
        args.latencyMs !== undefined
          ? Math.max(0, Math.trunc(args.latencyMs))
          : undefined,
      outcome: args.outcome,
      createdAt: Date.now(),
    });
  },
});

// ---------------------------------------------------------------------------
// Copilot context + grounded catalogue reads
// ---------------------------------------------------------------------------

const contextChecksValidator = v.object({
  criterion: v.string(),
  requirement: v.string(),
  result: v.string(),
  userValue: v.optional(v.string()),
  evidenceQuote: v.optional(v.string()),
});

const chatContextValidator = v.object({
  profile: v.union(
    v.object({
      displayName: v.string(),
      headline: v.optional(v.string()),
      countryOfResidence: v.string(),
      nationality: v.string(),
      dateOfBirth: v.optional(v.string()),
      educationLevel: v.string(),
      fieldOfStudy: v.string(),
      graduationYear: v.optional(v.number()),
      institution: v.optional(v.string()),
      skills: v.array(v.string()),
      interests: v.array(v.string()),
      experienceYears: v.optional(v.number()),
      careerGoals: v.string(),
      entrepreneurshipInterests: v.array(v.string()),
      preferredCategories: v.array(v.string()),
      preferredFunding: v.array(v.string()),
      preferredLocations: v.array(v.string()),
      preferredWorkModes: v.array(v.string()),
    }),
    v.null(),
  ),
  assessments: v.array(
    v.object({
      slug: v.string(),
      title: v.string(),
      organization: v.string(),
      status: eligibilityStatus,
      relevanceScore: v.number(),
      relevanceReasons: v.array(v.string()),
      missingInfo: v.array(v.string()),
      checks: v.array(contextChecksValidator),
    }),
  ),
  saved: v.array(
    v.object({
      slug: v.string(),
      title: v.string(),
      organization: v.string(),
      deadlineType: v.string(),
      deadlineAt: v.optional(v.number()),
    }),
  ),
  applications: v.array(
    v.object({
      slug: v.string(),
      title: v.string(),
      stage: v.string(),
      updatedAt: v.number(),
    }),
  ),
  generatedAt: v.number(),
});

export const getChatContext = query({
  args: {},
  returns: v.union(chatContextValidator, v.null()),
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return null;

    const profileDoc = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();

    const assessmentRows = await ctx.db
      .query("eligibilityAssessments")
      .withIndex("by_user_score", (q) => q.eq("userId", userId))
      .order("desc")
      .take(30);
    const assessments = [];
    for (const assessment of assessmentRows) {
      if (assessments.length >= 5) break;
      const opportunity = await ctx.db.get(assessment.opportunityId);
      if (!opportunity || opportunity.status !== "published") continue;
      assessments.push({
        slug: opportunity.slug,
        title: opportunity.title,
        organization: opportunity.organization,
        status: assessment.status,
        relevanceScore: assessment.relevanceScore,
        relevanceReasons: assessment.relevanceReasons.slice(0, 5),
        missingInfo: assessment.missingInfo.slice(0, 8),
        checks: assessment.checks.slice(0, 10).map((check) => ({
          criterion: check.criterion,
          requirement: check.requirement,
          result: check.result,
          ...(check.userValue !== undefined
            ? { userValue: check.userValue }
            : {}),
          ...(check.evidenceQuote !== undefined
            ? { evidenceQuote: check.evidenceQuote }
            : {}),
        })),
      });
    }

    const savedRows = await ctx.db
      .query("savedOpportunities")
      .withIndex("by_user_saved", (q) => q.eq("userId", userId))
      .order("desc")
      .take(10);
    const saved = [];
    for (const row of savedRows) {
      const opportunity = await ctx.db.get(row.opportunityId);
      if (!opportunity) continue;
      saved.push({
        slug: opportunity.slug,
        title: opportunity.title,
        organization: opportunity.organization,
        deadlineType: opportunity.deadlineType,
        ...(opportunity.deadlineAt !== undefined
          ? { deadlineAt: opportunity.deadlineAt }
          : {}),
      });
    }

    const applicationRows = await ctx.db
      .query("applications")
      .withIndex("by_user_updated", (q) => q.eq("userId", userId))
      .order("desc")
      .take(10);
    const applications = [];
    for (const row of applicationRows) {
      const opportunity = await ctx.db.get(row.opportunityId);
      if (!opportunity) continue;
      applications.push({
        slug: opportunity.slug,
        title: opportunity.title,
        stage: row.stage,
        updatedAt: row.updatedAt,
      });
    }

    return {
      profile: profileDoc
        ? {
            displayName: profileDoc.displayName,
            ...(profileDoc.headline !== undefined
              ? { headline: profileDoc.headline }
              : {}),
            countryOfResidence: profileDoc.countryOfResidence,
            nationality: profileDoc.nationality,
            ...(profileDoc.dateOfBirth !== undefined
              ? { dateOfBirth: profileDoc.dateOfBirth }
              : {}),
            educationLevel: profileDoc.educationLevel,
            fieldOfStudy: profileDoc.fieldOfStudy,
            ...(profileDoc.graduationYear !== undefined
              ? { graduationYear: profileDoc.graduationYear }
              : {}),
            ...(profileDoc.institution !== undefined
              ? { institution: profileDoc.institution }
              : {}),
            skills: profileDoc.skills,
            interests: profileDoc.interests,
            ...(profileDoc.experienceYears !== undefined
              ? { experienceYears: profileDoc.experienceYears }
              : {}),
            careerGoals: profileDoc.careerGoals,
            entrepreneurshipInterests: profileDoc.entrepreneurshipInterests,
            preferredCategories: profileDoc.preferredCategories,
            preferredFunding: profileDoc.preferredFunding,
            preferredLocations: profileDoc.preferredLocations,
            preferredWorkModes: profileDoc.preferredWorkModes,
          }
        : null,
      assessments,
      saved,
      applications,
      generatedAt: Date.now(),
    };
  },
});

const storedEvidenceValidator = v.object({
  field: v.string(),
  value: v.string(),
  quote: v.string(),
  sourceUrl: v.string(),
});

const storedSourceValidator = v.object({
  id: v.id("opportunitySources"),
  url: v.string(),
  publisherDomain: v.string(),
  title: v.string(),
  sourceType: v.string(),
  verificationStatus: v.string(),
  capturedAt: v.number(),
  lastCheckedAt: v.optional(v.number()),
  evidence: v.array(storedEvidenceValidator),
});

const storedOpportunitySourcesValidator = v.object({
  slug: v.string(),
  opportunityId: v.id("opportunities"),
  title: v.string(),
  organization: v.string(),
  category: v.string(),
  applicationUrl: v.string(),
  deadlineType: v.string(),
  deadlineAt: v.optional(v.number()),
  verificationStatus: v.string(),
  lastVerifiedAt: v.optional(v.number()),
  sources: v.array(storedSourceValidator),
});

export const getStoredSources = query({
  args: { slugs: v.array(v.string()) },
  returns: v.array(storedOpportunitySourcesValidator),
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return [];
    const uniqueSlugs = Array.from(
      new Set(args.slugs.map((slug) => slug.trim()).filter(Boolean)),
    ).slice(0, 20);

    const results = [];
    for (const slug of uniqueSlugs) {
      const opportunity = await ctx.db
        .query("opportunities")
        .withIndex("by_slug", (q) => q.eq("slug", slug))
        .unique();
      if (!opportunity || opportunity.status !== "published") continue;

      const sourceRows = await ctx.db
        .query("opportunitySources")
        .withIndex("by_opportunity", (q) =>
          q.eq("opportunityId", opportunity._id),
        )
        .order("desc")
        .take(5);
      const orderedSources = [...sourceRows].sort((a, b) => {
        const aPrimary = opportunity.sourceId === a._id ? 0 : 1;
        const bPrimary = opportunity.sourceId === b._id ? 0 : 1;
        if (aPrimary !== bPrimary) return aPrimary - bPrimary;
        return b.capturedAt - a.capturedAt;
      });

      results.push({
        slug: opportunity.slug,
        opportunityId: opportunity._id,
        title: opportunity.title,
        organization: opportunity.organization,
        category: opportunity.category,
        applicationUrl: opportunity.applicationUrl,
        deadlineType: opportunity.deadlineType,
        ...(opportunity.deadlineAt !== undefined
          ? { deadlineAt: opportunity.deadlineAt }
          : {}),
        verificationStatus: opportunity.verificationStatus,
        ...(opportunity.lastVerifiedAt !== undefined
          ? { lastVerifiedAt: opportunity.lastVerifiedAt }
          : {}),
        sources: orderedSources.map((source) => ({
          id: source._id,
          url: source.url,
          publisherDomain: source.publisherDomain,
          title: source.title,
          sourceType: source.sourceType,
          verificationStatus: source.verificationStatus,
          capturedAt: source.capturedAt,
          ...(source.lastCheckedAt !== undefined
            ? { lastCheckedAt: source.lastCheckedAt }
            : {}),
          evidence: source.evidence.slice(0, 12),
        })),
      });
    }
    return results;
  },
});

export const listUpcomingDeadlines = query({
  args: {
    days: v.number(),
    limit: v.optional(v.number()),
  },
  returns: v.array(
    v.object({
      slug: v.string(),
      title: v.string(),
      organization: v.string(),
      category: v.string(),
      summary: v.string(),
      fundingType: v.string(),
      deadlineType: v.string(),
      deadlineAt: v.number(),
      locationScope: v.string(),
      sourceUrl: v.optional(v.string()),
      publisherDomain: v.optional(v.string()),
    }),
  ),
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return [];
    const now = Date.now();
    const days = Math.min(Math.max(Math.trunc(args.days), 1), 90);
    const limit = Math.min(Math.max(Math.trunc(args.limit ?? 10), 1), 25);
    const until = now + days * 24 * 60 * 60 * 1000;

    const candidates = await ctx.db
      .query("opportunities")
      .withIndex("by_deadline", (q) =>
        q.gte("deadlineAt", now).lte("deadlineAt", until),
      )
      .take(200);
    const upcoming = candidates
      .filter(
        (opportunity) =>
          opportunity.status === "published" &&
          opportunity.deadlineType === "fixed" &&
          opportunity.deadlineAt !== undefined,
      )
      .sort((a, b) => (a.deadlineAt ?? 0) - (b.deadlineAt ?? 0))
      .slice(0, limit);

    const results = [];
    for (const opportunity of upcoming) {
      let source = opportunity.sourceId
        ? await ctx.db.get(opportunity.sourceId)
        : null;
      if (!source) {
        const latestSource = await ctx.db
          .query("opportunitySources")
          .withIndex("by_opportunity", (q) =>
            q.eq("opportunityId", opportunity._id),
          )
          .order("desc")
          .first();
        source = latestSource ?? null;
      }
      results.push({
        slug: opportunity.slug,
        title: opportunity.title,
        organization: opportunity.organization,
        category: opportunity.category,
        summary: opportunity.summary,
        fundingType: opportunity.fundingType,
        deadlineType: opportunity.deadlineType,
        deadlineAt: opportunity.deadlineAt as number,
        locationScope: opportunity.locationScope,
        ...(source
          ? { sourceUrl: source.url, publisherDomain: source.publisherDomain }
          : {}),
      });
    }
    return results;
  },
});
