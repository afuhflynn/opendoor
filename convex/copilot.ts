import { ConvexError, type Infer, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalMutation,
  type MutationCtx,
  mutation,
  type QueryCtx,
  query,
} from "./_generated/server";
import { buildAssessment } from "./lib/assessments";
import { getCurrentUserId, requireCurrentUserId } from "./lib/auth";
import { enforceRateLimit } from "./lib/rateLimit";
import {
  aiRunOutcome,
  fundingType,
  opportunityCategory,
  researchMessagePart,
} from "./validators";

const MAX_MESSAGES = 120;
const LOCK_MS = 180_000;
const DAY = 86_400_000;

type Part = Infer<typeof researchMessagePart>;
type Json = Record<string, unknown>;

function fail(code: string, message: string): never {
  throw new ConvexError({ code, message });
}

function obj(value: unknown): Json {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Json)
    : {};
}

function decode(part: Part): Json {
  if (!part.partJson) return { type: part.type, text: part.text };
  return obj(JSON.parse(part.partJson));
}

function encode(part: Json): Part {
  const type = String(part.type);
  return {
    type,
    ...(typeof part.text === "string" ? { text: part.text } : {}),
    ...(typeof part.state === "string" ? { state: part.state } : {}),
    ...(type.startsWith("tool-") ? { toolName: type.slice(5) } : {}),
    partJson: JSON.stringify(part),
  };
}

async function ownedThread(
  ctx: QueryCtx,
  userId: string,
  threadId: string,
): Promise<Doc<"researchThreads">> {
  const id = ctx.db.normalizeId("researchThreads", threadId);
  const thread = id ? await ctx.db.get(id) : null;
  if (!thread || thread.userId !== userId) {
    return fail("NOT_FOUND", "Research thread not found.");
  }
  return thread;
}

async function threadMessages(ctx: QueryCtx, threadId: Id<"researchThreads">) {
  return await ctx.db
    .query("researchMessages")
    .withIndex("by_thread_created", (q) => q.eq("threadId", threadId))
    .order("asc")
    .take(MAX_MESSAGES + 2);
}

function iso(value: number | undefined): string | null {
  return value === undefined ? null : new Date(value).toISOString();
}

function httpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

async function findOpportunity(
  ctx: QueryCtx,
  idOrSlug: string,
): Promise<Doc<"opportunities"> | null> {
  const id = ctx.db.normalizeId("opportunities", idOrSlug);
  const item = id
    ? await ctx.db.get(id)
    : await ctx.db
        .query("opportunities")
        .withIndex("by_slug", (q) => q.eq("slug", idOrSlug))
        .unique();
  if (!item || (item.status !== "published" && item.status !== "closed")) {
    return null;
  }
  return item;
}

async function sourcesFor(ctx: QueryCtx, item: Doc<"opportunities">) {
  const sources = await ctx.db
    .query("opportunitySources")
    .withIndex("by_opportunity", (q) => q.eq("opportunityId", item._id))
    .take(5);
  if (item.sourceId && !sources.some((s) => s._id === item.sourceId)) {
    const primary = await ctx.db.get(item.sourceId);
    if (primary) sources.unshift(primary);
  }
  return sources
    .filter((s) => httpUrl(s.url))
    .map((s) => ({
      sourceKey: String(s._id),
      opportunityId: String(item._id),
      opportunityTitle: item.title,
      title: s.title,
      url: s.url,
      quote: (s.evidence[0]?.quote ?? "").slice(0, 600),
      lastCheckedAt: iso(s.lastCheckedAt ?? s.capturedAt),
      isDemo: item.isDemo,
      evidence: s.evidence.slice(0, 8).map((e) => ({
        field: e.field,
        value: e.value.slice(0, 300),
        quote: e.quote.slice(0, 600),
      })),
    }));
}

async function userState(
  ctx: QueryCtx,
  userId: string,
  opportunityId: Id<"opportunities">,
) {
  const saved = await ctx.db
    .query("savedOpportunities")
    .withIndex("by_user_opportunity", (q) =>
      q.eq("userId", userId).eq("opportunityId", opportunityId),
    )
    .unique();
  const application = await ctx.db
    .query("applications")
    .withIndex("by_user_opportunity", (q) =>
      q.eq("userId", userId).eq("opportunityId", opportunityId),
    )
    .unique();
  return {
    saved: Boolean(saved),
    application: application
      ? { id: String(application._id), stage: application.stage }
      : null,
  };
}

async function summary(
  ctx: QueryCtx,
  userId: string,
  item: Doc<"opportunities">,
  detailed = false,
) {
  const sources = await sourcesFor(ctx, item);
  return {
    id: String(item._id),
    slug: item.slug,
    title: item.title,
    organization: item.organization,
    category: item.category,
    summary: item.summary.slice(0, 800),
    fundingType: item.fundingType,
    fundingDetails: item.fundingDetails.slice(0, 500),
    locationScope: item.locationScope,
    countries: item.countries,
    nationalityRules: item.nationalityRules,
    deadlineType: item.deadlineType,
    deadline: iso(item.deadlineAt),
    status: item.status,
    verificationStatus: item.verificationStatus,
    isDemo: item.isDemo,
    ...(await userState(ctx, userId, item._id)),
    sources: detailed
      ? sources
      : sources.slice(0, 1).map(({ evidence: _evidence, ...source }) => source),
  };
}

async function published(ctx: QueryCtx) {
  return await ctx.db
    .query("opportunities")
    .withIndex("by_status", (q) => q.eq("status", "published"))
    .take(500);
}

function isOpen(item: Doc<"opportunities">, now: number) {
  return (
    item.status === "published" &&
    (item.deadlineAt === undefined || item.deadlineAt >= now)
  );
}

const STOP = new Set(
  "a an and are for from in is me my of on open or the to with what which show find opportunities opportunity any i can please give list".split(
    " ",
  ),
);

export const listThreads = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return [];
    const rows = await ctx.db
      .query("researchThreads")
      .withIndex("by_user_updated", (q) => q.eq("userId", userId))
      .order("desc")
      .take(100);
    return rows.map((t) => ({
      _id: t._id,
      title: t.title,
      lastMessagePreview: t.lastMessagePreview,
      updatedAt: t.updatedAt,
    }));
  },
});

export const getThread = query({
  args: { threadId: v.string() },
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return null;
    const id = ctx.db.normalizeId("researchThreads", args.threadId);
    const thread = id ? await ctx.db.get(id) : null;
    if (!thread || thread.userId !== userId) return null;
    return {
      thread: {
        _id: thread._id,
        title: thread.title,
        updatedAt: thread.updatedAt,
        lockUntil: thread.lockUntil ?? null,
      },
      messages: await threadMessages(ctx, thread._id),
    };
  },
});

export const createThread = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireCurrentUserId(ctx);
    await enforceRateLimit(ctx, "researchThread", userId);
    const now = Date.now();
    return await ctx.db.insert("researchThreads", {
      userId,
      title: "New research",
      lastMessagePreview: "",
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const renameThread = mutation({
  args: { threadId: v.string(), title: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const thread = await ownedThread(ctx, userId, args.threadId);
    const title = args.title.trim();
    if (!title || title.length > 160) {
      fail("INVALID_INPUT", "Title must contain between 1 and 160 characters.");
    }
    await ctx.db.patch(thread._id, { title, titleCustomized: true });
    return null;
  },
});

export const deleteThread = mutation({
  args: { threadId: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const thread = await ownedThread(ctx, userId, args.threadId);
    const messages = await ctx.db
      .query("researchMessages")
      .withIndex("by_thread_created", (q) => q.eq("threadId", thread._id))
      .collect();
    for (const message of messages) await ctx.db.delete(message._id);
    const actions = await ctx.db
      .query("copilotActions")
      .withIndex("by_thread_approval", (q) => q.eq("threadId", thread._id))
      .collect();
    for (const action of actions) await ctx.db.delete(action._id);
    await ctx.db.delete(thread._id);
    return null;
  },
});

/**
 * Start one serialized turn. Conversation history always comes from Convex;
 * client-supplied assistant messages are never used.
 */
export const beginTurn = mutation({
  args: {
    threadId: v.optional(v.string()),
    lockId: v.string(),
    kind: v.union(
      v.literal("message"),
      v.literal("retry"),
      v.literal("approval"),
    ),
    messageId: v.optional(v.string()),
    text: v.optional(v.string()),
    title: v.optional(v.string()),
    decision: v.optional(
      v.object({ approvalId: v.string(), approved: v.boolean() }),
    ),
  },
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    await enforceRateLimit(ctx, "researchMessage", userId);
    const now = Date.now();
    let thread: Doc<"researchThreads">;
    if (args.threadId) {
      thread = await ownedThread(ctx, userId, args.threadId);
    } else {
      if (args.kind !== "message") {
        return fail("INVALID_INPUT", "A research thread is required.");
      }
      const id = await ctx.db.insert("researchThreads", {
        userId,
        title: "New research",
        lastMessagePreview: "",
        createdAt: now,
        updatedAt: now,
      });
      const created = await ctx.db.get(id);
      if (!created) return fail("NOT_FOUND", "Research thread not found.");
      thread = created;
    }

    if (thread.lockUntil && thread.lockUntil > now) {
      fail("CONFLICT", "A response is already being generated in this thread.");
    }

    const messages = await threadMessages(ctx, thread._id);
    const last = messages[messages.length - 1];

    if (args.kind === "message") {
      const text = args.text?.trim() ?? "";
      if (!text || text.length > 4000 || !args.messageId) {
        return fail(
          "INVALID_INPUT",
          "Enter a message of 1 to 4000 characters.",
        );
      }
      if (messages.length >= MAX_MESSAGES) {
        fail(
          "THREAD_LIMIT",
          "This conversation is full. Start a new research conversation.",
        );
      }
      if (messages.some((m) => m.messageId === args.messageId)) {
        fail("CONFLICT", "This message was already sent.");
      }

      // A new question supersedes any unanswered proposals. Nothing pending
      // is executed without an explicit approval.
      if (last?.role === "assistant") {
        let changed = false;
        const parts = last.parts.map((stored) => {
          const part = decode(stored);
          if (
            part.state === "approval-requested" ||
            part.state === "approval-responded"
          ) {
            changed = true;
            return encode({
              ...part,
              state: "output-denied",
              approval: {
                ...obj(part.approval),
                approved: false,
                reason: "Superseded by a new message.",
              },
            });
          }
          return stored;
        });
        if (changed) await ctx.db.patch(last._id, { parts });
      }

      await ctx.db.insert("researchMessages", {
        threadId: thread._id,
        userId,
        role: "user",
        messageId: args.messageId,
        parts: [encode({ type: "text", text })],
        createdAt: Math.max(now, (last?.createdAt ?? 0) + 1),
      });
      await ctx.db.patch(thread._id, {
        ...(messages.length === 0 && !thread.titleCustomized
          ? { title: (args.title ?? text).slice(0, 160) }
          : {}),
        lastMessagePreview: text.slice(0, 160),
      });
    } else if (args.kind === "retry") {
      if (!last) return fail("INVALID_INPUT", "There is nothing to retry.");
      if (last.role === "assistant") {
        const parts = last.parts.map(decode);
        const interrupted = parts.some(
          (p) =>
            p.type === "data-status" &&
            ["error", "aborted"].includes(String(obj(p.data).status)),
        );
        if (!interrupted) {
          return fail(
            "INVALID_INPUT",
            "The last response does not need a retry.",
          );
        }
        const preserve = parts.some(
          (p) =>
            [
              "tool-saveOpportunity",
              "tool-createApplication",
              "tool-addApplicationTask",
            ].includes(String(p.type)) &&
            (p.state === "output-available" ||
              p.state === "output-denied" ||
              p.state === "approval-requested"),
        );
        if (!preserve) {
          await ctx.db.delete(last._id);
        } else {
          // Keep completed actions so a retry cannot repeat them.
          const kept = parts.filter((p) => p.type !== "data-status");
          await ctx.db.patch(last._id, { parts: kept.map(encode) });
        }
      }
    } else {
      const decision = args.decision;
      if (!decision || !last || last.role !== "assistant") {
        return fail("INVALID_APPROVAL", "No pending action was found.");
      }
      let found = false;
      const parts = last.parts.map((stored) => {
        const part = decode(stored);
        const approval = obj(part.approval);
        if (
          part.state === "approval-requested" &&
          approval.id === decision.approvalId
        ) {
          found = true;
          return encode({
            ...part,
            state: "approval-responded",
            approval: { ...approval, approved: decision.approved },
          });
        }
        return stored;
      });
      if (!found) {
        return fail(
          "INVALID_APPROVAL",
          "This action is no longer awaiting approval.",
        );
      }
      await ctx.db.patch(last._id, { parts });
      if (parts.some((p) => decode(p).state === "approval-requested")) {
        return {
          threadId: String(thread._id),
          waitingForApproval: true,
          firstTurn: false,
          messages: await threadMessages(ctx, thread._id),
        };
      }
    }

    await ctx.db.patch(thread._id, {
      lockId: args.lockId,
      lockUntil: now + LOCK_MS,
      updatedAt: now,
    });
    const updated = await threadMessages(ctx, thread._id);
    return {
      threadId: String(thread._id),
      waitingForApproval: false,
      firstTurn:
        updated.length === 1 &&
        updated[0]?.role === "user" &&
        !thread.titleCustomized,
      messages: updated,
    };
  },
});

export const finishTurn = mutation({
  args: {
    threadId: v.string(),
    lockId: v.string(),
    messageId: v.string(),
    parts: v.array(researchMessagePart),
    run: v.optional(
      v.object({
        model: v.string(),
        provider: v.string(),
        promptTokens: v.optional(v.number()),
        completionTokens: v.optional(v.number()),
        latencyMs: v.number(),
        outcome: aiRunOutcome,
      }),
    ),
  },
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const id = ctx.db.normalizeId("researchThreads", args.threadId);
    const thread = id ? await ctx.db.get(id) : null;
    // The user may delete a thread while its response is streaming.
    if (!thread) return null;
    if (thread.userId !== userId) {
      return fail("NOT_FOUND", "Research thread not found.");
    }
    if (thread.lockId !== args.lockId) {
      return fail("CONFLICT", "This response is no longer current.");
    }
    if (JSON.stringify(args.parts).length > 800_000) {
      return fail("INVALID_INPUT", "The response is too large to save.");
    }

    const now = Date.now();
    if (args.parts.length > 0) {
      const messages = await threadMessages(ctx, thread._id);
      const last = messages[messages.length - 1];
      if (last?.role === "assistant" && last.messageId === args.messageId) {
        await ctx.db.patch(last._id, { parts: args.parts });
      } else {
        await ctx.db.insert("researchMessages", {
          threadId: thread._id,
          userId,
          role: "assistant",
          messageId: args.messageId,
          parts: args.parts,
          createdAt: Math.max(now, (last?.createdAt ?? 0) + 1),
        });
      }
      const preview = args.parts
        .filter((p) => p.type === "text")
        .map((p) => p.text ?? "")
        .join(" ")
        .trim();
      await ctx.db.patch(thread._id, {
        lastMessagePreview: (preview || "Research update").slice(0, 160),
        updatedAt: now,
      });
    }
    if (args.run) {
      await ctx.db.insert("aiRuns", {
        userId,
        task: "chat",
        ...args.run,
        createdAt: now,
      });
    }
    await ctx.db.patch(thread._id, {
      lockId: undefined,
      lockUntil: undefined,
    });
    return null;
  },
});

export const releaseTurn = mutation({
  args: { threadId: v.string(), lockId: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const id = ctx.db.normalizeId("researchThreads", args.threadId);
    const thread = id ? await ctx.db.get(id) : null;
    if (thread && thread.userId === userId && thread.lockId === args.lockId) {
      await ctx.db.patch(thread._id, {
        lockId: undefined,
        lockUntil: undefined,
      });
    }
    return null;
  },
});

export const setGeneratedTitle = mutation({
  args: { threadId: v.string(), title: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const id = ctx.db.normalizeId("researchThreads", args.threadId);
    const thread = id ? await ctx.db.get(id) : null;
    if (!thread || thread.userId !== userId || thread.titleCustomized) {
      return null;
    }
    const title = args.title.trim().slice(0, 80);
    if (title) await ctx.db.patch(thread._id, { title });
    return null;
  },
});

async function webSearchStatus(
  ctx: QueryCtx,
  search: Doc<"copilotWebSearches">,
) {
  const jobs = [];
  for (const jobId of search.jobIds) {
    const job = await ctx.db.get(jobId);
    if (!job) continue;
    const opportunity = job.opportunityId
      ? await ctx.db.get(job.opportunityId)
      : null;
    const visible =
      opportunity &&
      (opportunity.status === "published" || opportunity.status === "closed");
    jobs.push({
      jobId: String(job._id),
      sourceUrl: job.sourceUrl,
      status: job.status,
      opportunityId: visible ? String(opportunity._id) : null,
      title: visible ? opportunity.title : null,
    });
  }
  return {
    searchId: String(search._id),
    query: search.query,
    status: search.status,
    error: search.error ?? null,
    jobs,
  };
}

export const getWebSearch = query({
  args: { searchId: v.string() },
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return null;
    const id = ctx.db.normalizeId("copilotWebSearches", args.searchId);
    const search = id ? await ctx.db.get(id) : null;
    if (!search || search.userId !== userId) return null;
    return await webSearchStatus(ctx, search);
  },
});

async function recentWebSearches(ctx: QueryCtx, userId: string) {
  const rows = await ctx.db
    .query("copilotWebSearches")
    .withIndex("by_user_created", (q) => q.eq("userId", userId))
    .order("desc")
    .take(3);
  return await Promise.all(rows.map((row) => webSearchStatus(ctx, row)));
}

export const context = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireCurrentUserId(ctx);
    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();

    const assessments = await ctx.db
      .query("eligibilityAssessments")
      .withIndex("by_user_score", (q) => q.eq("userId", userId))
      .order("desc")
      .take(8);
    const top = [];
    for (const a of assessments) {
      const item = await ctx.db.get(a.opportunityId);
      if (item?.status === "published") {
        top.push({
          opportunityId: String(item._id),
          title: item.title,
          status: a.status,
          missingInfo: a.missingInfo.slice(0, 5),
        });
      }
    }

    const savedRows = await ctx.db
      .query("savedOpportunities")
      .withIndex("by_user_saved", (q) => q.eq("userId", userId))
      .order("desc")
      .take(8);
    const saved = [];
    for (const row of savedRows) {
      const item = await ctx.db.get(row.opportunityId);
      if (item && (item.status === "published" || item.status === "closed")) {
        saved.push({ opportunityId: String(item._id), title: item.title });
      }
    }

    const applicationRows = await ctx.db
      .query("applications")
      .withIndex("by_user_updated", (q) => q.eq("userId", userId))
      .order("desc")
      .take(8);
    const applications = [];
    for (const row of applicationRows) {
      const item = await ctx.db.get(row.opportunityId);
      if (item && (item.status === "published" || item.status === "closed")) {
        applications.push({
          applicationId: String(row._id),
          opportunityId: String(item._id),
          title: item.title,
          stage: row.stage,
        });
      }
    }

    return {
      // Deliberately omit name, institution, birth date and account details.
      profile: profile
        ? {
            countryOfResidence: profile.countryOfResidence,
            nationality: profile.nationality,
            educationLevel: profile.educationLevel,
            fieldOfStudy: profile.fieldOfStudy,
            graduationYear: profile.graduationYear ?? null,
            experienceYears: profile.experienceYears ?? null,
            skills: profile.skills.slice(0, 20),
            interests: profile.interests.slice(0, 20),
            careerGoals: profile.careerGoals.slice(0, 800),
            preferredCategories: profile.preferredCategories,
            preferredFunding: profile.preferredFunding,
            preferredLocations: profile.preferredLocations,
            preferredWorkModes: profile.preferredWorkModes,
          }
        : null,
      assessments: top,
      saved,
      applications,
      recentWebSearches: await recentWebSearches(ctx, userId),
    };
  },
});

export const searchOpportunities = query({
  args: {
    query: v.string(),
    category: v.optional(opportunityCategory),
    location: v.optional(v.string()),
    funding: v.optional(fundingType),
    deadlineBefore: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const now = Date.now();
    const location = args.location?.trim().toLowerCase() ?? "";
    const terms = args.query
      .toLowerCase()
      .slice(0, 500)
      .split(/[^\p{L}\p{N}]+/u)
      .filter((t) => t.length > 1 && !STOP.has(t))
      .map((t) => (t.length > 4 && t.endsWith("s") ? t.slice(0, -1) : t));

    const items = (await published(ctx)).filter((item) => {
      if (!isOpen(item, now)) return false;
      if (args.category && item.category !== args.category) return false;
      if (args.funding && item.fundingType !== args.funding) return false;
      if (
        args.deadlineBefore !== undefined &&
        (item.deadlineAt === undefined || item.deadlineAt > args.deadlineBefore)
      ) {
        return false;
      }
      if (location) {
        const places = [
          item.locationScope,
          ...item.countries,
          ...item.nationalityRules.countries,
          ...item.workModes,
        ]
          .join(" ")
          .toLowerCase();
        const wanted =
          location === "cameroonian" || location === "cameroonians"
            ? "cameroon"
            : location;
        const regional =
          (wanted === "cameroon" && item.locationScope === "africa") ||
          item.locationScope === "worldwide" ||
          item.nationalityRules.scope === "all";
        if (!places.includes(wanted) && !regional) return false;
      }
      return true;
    });

    const ranked = items
      .map((item) => {
        const title = `${item.title} ${item.organization}`.toLowerCase();
        const body = [
          item.searchText,
          item.summary,
          item.description,
          item.category,
          item.fundingType.replaceAll("_", " "),
          ...item.fieldsOfStudy,
          ...item.countries,
        ]
          .join(" ")
          .toLowerCase();
        const score = terms.reduce(
          (sum, term) =>
            sum +
            (title.includes(term) ? 3 : 0) +
            (body.includes(term) ? 1 : 0),
          0,
        );
        return { item, score };
      })
      .filter((r) => terms.length === 0 || r.score > 0)
      .sort(
        (a, b) =>
          b.score - a.score ||
          (a.item.deadlineAt ?? Number.MAX_SAFE_INTEGER) -
            (b.item.deadlineAt ?? Number.MAX_SAFE_INTEGER),
      )
      .slice(0, 6);

    return await Promise.all(ranked.map((r) => summary(ctx, userId, r.item)));
  },
});

export const getOpportunity = query({
  args: { idOrSlug: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const item = await findOpportunity(ctx, args.idOrSlug);
    if (!item) return null;
    return {
      ...(await summary(ctx, userId, item, true)),
      description: item.description.slice(0, 3000),
      benefits: item.benefits.slice(0, 15),
      requiredDocuments: item.requiredDocuments.slice(0, 20),
      educationLevels: item.educationLevels,
      fieldsOfStudy: item.fieldsOfStudy,
      ageMin: item.ageMin ?? null,
      ageMax: item.ageMax ?? null,
      experienceYearsMin: item.experienceYearsMin ?? null,
      restrictions: item.restrictions ?? [],
      applicationUrl: httpUrl(item.applicationUrl) ? item.applicationUrl : null,
      instructions: item.instructions.slice(0, 1500),
    };
  },
});

export const checkMyEligibility = query({
  args: { opportunityId: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const item = await findOpportunity(ctx, args.opportunityId);
    if (!item)
      return { found: false as const, reason: "Opportunity not found." };
    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    const opportunity = await summary(ctx, userId, item, true);
    if (!profile) {
      return {
        found: true as const,
        profileMissing: true as const,
        opportunity,
      };
    }
    const assessment = buildAssessment(profile, item, Date.now());
    return {
      found: true as const,
      profileMissing: false as const,
      opportunity,
      status: assessment.status,
      checks: assessment.checks.map((c) => ({
        criterion: c.criterion,
        requirement: c.requirement,
        userValue: c.userValue ?? null,
        result: c.result,
        evidenceQuote: c.evidenceQuote ?? null,
      })),
      missingInfo: assessment.missingInfo,
      engineVersion: assessment.engineVersion,
    };
  },
});

export const listUpcomingDeadlines = query({
  args: { days: v.number() },
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    if (!Number.isFinite(args.days) || args.days < 1 || args.days > 180) {
      return fail("INVALID_INPUT", "Days must be between 1 and 180.");
    }
    const now = Date.now();
    const end = now + args.days * DAY;
    const items = (await published(ctx))
      .filter(
        (item) =>
          item.deadlineType === "fixed" &&
          item.deadlineAt !== undefined &&
          item.deadlineAt >= now &&
          item.deadlineAt <= end,
      )
      .sort((a, b) => (a.deadlineAt ?? 0) - (b.deadlineAt ?? 0))
      .slice(0, 10);
    return await Promise.all(items.map((item) => summary(ctx, userId, item)));
  },
});

export const describeTarget = query({
  args: {
    opportunityId: v.optional(v.string()),
    applicationId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return null;
    if (args.applicationId) {
      const id = ctx.db.normalizeId("applications", args.applicationId);
      const app = id ? await ctx.db.get(id) : null;
      if (!app || app.userId !== userId) return null;
      const item = await ctx.db.get(app.opportunityId);
      return {
        title: item?.title ?? "Your application",
        saved: false,
        applicationId: String(app._id),
        stage: app.stage,
      };
    }
    if (args.opportunityId) {
      const item = await findOpportunity(ctx, args.opportunityId);
      if (!item) return null;
      const state = await userState(ctx, userId, item._id);
      return {
        title: item.title,
        saved: state.saved,
        applicationId: state.application?.id ?? null,
        stage: state.application?.stage ?? null,
      };
    }
    return null;
  },
});

async function insertAction(
  ctx: MutationCtx,
  userId: string,
  action: Json,
): Promise<Json> {
  const now = Date.now();
  if (action.name === "addApplicationTask") {
    const id = ctx.db.normalizeId("applications", String(action.applicationId));
    const app = id ? await ctx.db.get(id) : null;
    if (!app || app.userId !== userId) {
      return fail("NOT_FOUND", "Application not found.");
    }
    const title = String(action.title ?? "").trim();
    if (!title || title.length > 200) {
      return fail("INVALID_INPUT", "Task title must be 1 to 200 characters.");
    }
    await enforceRateLimit(ctx, "taskWrite", userId);
    const tasks = await ctx.db
      .query("applicationTasks")
      .withIndex("by_application", (q) => q.eq("applicationId", app._id))
      .collect();
    const order =
      tasks.reduce((max, task) => Math.max(max, task.order), -1) + 1;
    const type =
      action.type === "document" || action.type === "reminder"
        ? action.type
        : "action";
    const taskId = await ctx.db.insert("applicationTasks", {
      applicationId: app._id,
      userId,
      title,
      ...(typeof action.description === "string" && action.description.trim()
        ? { description: action.description.trim().slice(0, 1000) }
        : {}),
      ...(typeof action.dueAt === "number" ? { dueAt: action.dueAt } : {}),
      type,
      order,
    });
    return {
      done: true,
      taskId: String(taskId),
      applicationId: String(app._id),
      title,
    };
  }

  const item = await findOpportunity(ctx, String(action.opportunityId ?? ""));
  if (!item || item.status !== "published") {
    return fail("NOT_FOUND", "Published opportunity not found.");
  }

  if (action.name === "saveOpportunity") {
    await enforceRateLimit(ctx, "savedToggle", userId);
    const existing = await ctx.db
      .query("savedOpportunities")
      .withIndex("by_user_opportunity", (q) =>
        q.eq("userId", userId).eq("opportunityId", item._id),
      )
      .unique();
    if (!existing) {
      await ctx.db.insert("savedOpportunities", {
        userId,
        opportunityId: item._id,
        savedAt: now,
        watchEnabled: false,
        watchCadence: "weekly",
      });
    }
    return {
      done: true,
      saved: true,
      opportunityId: String(item._id),
      title: item.title,
    };
  }

  if (action.name === "createApplication") {
    await enforceRateLimit(ctx, "applicationWrite", userId);
    const existing = await ctx.db
      .query("applications")
      .withIndex("by_user_opportunity", (q) =>
        q.eq("userId", userId).eq("opportunityId", item._id),
      )
      .unique();
    const applicationId =
      existing?._id ??
      (await ctx.db.insert("applications", {
        userId,
        opportunityId: item._id,
        stage: "preparing",
        notes: "",
        createdAt: now,
        updatedAt: now,
      }));
    return {
      done: true,
      applicationId: String(applicationId),
      opportunityId: String(item._id),
      title: item.title,
      alreadyExisted: Boolean(existing),
    };
  }
  return fail("INVALID_INPUT", "Unknown action.");
}

/**
 * Executes a change only when the stored conversation records the user's
 * approval for this exact tool call. Replays return the original result.
 */
export const executeApprovedAction = mutation({
  args: {
    threadId: v.string(),
    lockId: v.string(),
    toolCallId: v.string(),
    name: v.union(
      v.literal("saveOpportunity"),
      v.literal("createApplication"),
      v.literal("addApplicationTask"),
    ),
    inputJson: v.string(),
  },
  handler: async (ctx, args): Promise<string> => {
    const userId = await requireCurrentUserId(ctx);
    const thread = await ownedThread(ctx, userId, args.threadId);
    if (thread.lockId !== args.lockId) {
      return fail("CONFLICT", "This response is no longer current.");
    }
    const messages = await threadMessages(ctx, thread._id);
    const last = messages[messages.length - 1];
    const part =
      last?.role === "assistant"
        ? last.parts
            .map(decode)
            .find(
              (p) =>
                p.toolCallId === args.toolCallId &&
                p.type === `tool-${args.name}`,
            )
        : undefined;
    const approval = obj(part?.approval);
    if (
      !part ||
      part.state !== "approval-responded" ||
      approval.approved !== true ||
      typeof approval.id !== "string"
    ) {
      return fail("APPROVAL_REQUIRED", "User approval is required.");
    }
    if (stable(part.input) !== stable(JSON.parse(args.inputJson))) {
      return fail(
        "APPROVAL_REQUIRED",
        "The action differs from the approved one.",
      );
    }
    const approvalId = approval.id;
    const previous = await ctx.db
      .query("copilotActions")
      .withIndex("by_thread_approval", (q) =>
        q.eq("threadId", thread._id).eq("approvalId", approvalId),
      )
      .unique();
    if (previous) return previous.resultJson;

    const input = { ...obj(part.input) };
    const action: Json = { ...input, name: args.name };
    if (typeof input.dueDate === "string") {
      const due = Date.parse(input.dueDate);
      if (Number.isFinite(due)) action.dueAt = due;
    }
    const result = await insertAction(ctx, userId, action);
    const resultJson = JSON.stringify(result);
    await ctx.db.insert("copilotActions", {
      userId,
      threadId: thread._id,
      approvalId,
      resultJson,
      createdAt: Date.now(),
    });
    return resultJson;
  },
});

function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value)
      .filter((key) => (value as Json)[key] !== undefined)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stable((value as Json)[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

export const queueWebSearch = mutation({
  args: { query: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const text = args.query.trim();
    if (text.length < 3 || text.length > 300) {
      return fail("INVALID_INPUT", "Search query must be 3 to 300 characters.");
    }
    await enforceRateLimit(ctx, "researchWeb", userId);
    const now = Date.now();
    return await ctx.db.insert("copilotWebSearches", {
      userId,
      query: text,
      status: "queued",
      jobIds: [],
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const failMyWebSearch = mutation({
  args: { searchId: v.id("copilotWebSearches") },
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const search = await ctx.db.get(args.searchId);
    if (!search || search.userId !== userId) {
      return fail("NOT_FOUND", "Search not found.");
    }
    if (search.status === "queued") {
      await ctx.db.patch(search._id, {
        status: "failed",
        error: "The research queue is unavailable. Try again later.",
        updatedAt: Date.now(),
      });
    }
    return null;
  },
});

export const addWebSearchResults = internalMutation({
  args: {
    searchId: v.id("copilotWebSearches"),
    urls: v.array(v.string()),
    status: v.union(
      v.literal("running"),
      v.literal("completed"),
      v.literal("failed"),
    ),
    error: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const search = await ctx.db.get(args.searchId);
    if (!search) return fail("NOT_FOUND", "Search not found.");
    const now = Date.now();

    // Retried worker steps reuse the jobs created by the first attempt.
    if (search.status === "completed") {
      const existing = [];
      for (const jobId of search.jobIds) {
        const job = await ctx.db.get(jobId);
        if (job)
          existing.push({ jobId: String(jobId), sourceUrl: job.sourceUrl });
      }
      return { userId: search.userId, jobs: existing };
    }

    const jobs: { jobId: string; sourceUrl: string }[] = [];
    const jobIds = [...search.jobIds];
    if (args.status === "completed") {
      for (const url of [...new Set(args.urls)].slice(0, 3)) {
        if (!httpUrl(url)) continue;
        const jobId = await ctx.db.insert("ingestionJobs", {
          userId: search.userId,
          sourceUrl: url,
          kind: "url",
          status: "queued",
          createdAt: now,
          updatedAt: now,
        });
        jobIds.push(jobId);
        jobs.push({ jobId: String(jobId), sourceUrl: url });
      }
    }
    await ctx.db.patch(search._id, {
      status: args.status,
      jobIds,
      ...(args.error ? { error: args.error.slice(0, 300) } : {}),
      updatedAt: now,
    });
    return { userId: search.userId, jobs };
  },
});
