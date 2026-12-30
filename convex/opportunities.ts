import { ConvexError, v } from "convex/values";
import { buildOpportunitySearchText } from "../lib/contracts/opportunity";
import { normalizeWorkMode } from "../lib/eligibility/normalize";
import { internalMutation, query } from "./_generated/server";
import { recomputeAssessmentsForOpportunity } from "./lib/assessments";
import {
  fundingType,
  locationScope,
  opportunityCategory,
  opportunityDoc,
  opportunityInsertFields,
  opportunityStatus,
  opportunityUpdateFields,
} from "./validators";

const listArgs = {
  category: v.optional(opportunityCategory),
  fundingType: v.optional(fundingType),
  locationScope: v.optional(locationScope),
  workMode: v.optional(v.string()),
  deadlineBefore: v.optional(v.number()),
  limit: v.optional(v.number()),
};

function clampLimit(limit: number | undefined) {
  return Math.min(Math.max(Math.trunc(limit ?? 50), 1), 100);
}

function sortByDeadline<T extends { deadlineAt?: number; updatedAt: number }>(
  items: T[],
) {
  return items.sort((a, b) => {
    const aDeadline = a.deadlineAt ?? Number.POSITIVE_INFINITY;
    const bDeadline = b.deadlineAt ?? Number.POSITIVE_INFINITY;
    if (aDeadline !== bDeadline) return aDeadline - bDeadline;
    return b.updatedAt - a.updatedAt;
  });
}

export const list = query({
  args: listArgs,
  returns: v.array(opportunityDoc),
  handler: async (ctx, args) => {
    const limit = clampLimit(args.limit);
    let results = await ctx.db
      .query("opportunities")
      .withIndex("by_status", (q) => q.eq("status", "published"))
      .take(500);

    if (args.category) {
      results = results.filter((item) => item.category === args.category);
    }
    if (args.fundingType) {
      results = results.filter((item) => item.fundingType === args.fundingType);
    }
    if (args.locationScope) {
      results = results.filter(
        (item) => item.locationScope === args.locationScope,
      );
    }
    const deadlineBefore = args.deadlineBefore;
    if (deadlineBefore !== undefined) {
      results = results.filter(
        (item) =>
          item.deadlineAt !== undefined && item.deadlineAt <= deadlineBefore,
      );
    }
    if (args.workMode) {
      const wanted = normalizeWorkMode(args.workMode);
      results = results.filter((item) =>
        item.workModes.some((mode) => normalizeWorkMode(mode) === wanted),
      );
    }

    return sortByDeadline(results).slice(0, limit);
  },
});

export const search = query({
  args: {
    query: v.string(),
    ...listArgs,
  },
  returns: v.array(opportunityDoc),
  handler: async (ctx, args) => {
    const limit = clampLimit(args.limit);
    const term = args.query.trim();
    if (!term) return [];

    const results = await ctx.db
      .query("opportunities")
      .withSearchIndex("search_title", (q) => {
        let search = q.search("searchText", term).eq("status", "published");
        if (args.category) search = search.eq("category", args.category);
        if (args.fundingType) {
          search = search.eq("fundingType", args.fundingType);
        }
        if (args.locationScope) {
          search = search.eq("locationScope", args.locationScope);
        }
        return search;
      })
      .take(100);

    let filtered = results;
    const deadlineBefore = args.deadlineBefore;
    if (deadlineBefore !== undefined) {
      filtered = filtered.filter(
        (item) =>
          item.deadlineAt !== undefined && item.deadlineAt <= deadlineBefore,
      );
    }
    if (args.workMode) {
      const wanted = normalizeWorkMode(args.workMode);
      filtered = filtered.filter((item) =>
        item.workModes.some((mode) => normalizeWorkMode(mode) === wanted),
      );
    }

    return sortByDeadline(filtered).slice(0, limit);
  },
});

export const getBySlug = query({
  args: { slug: v.string() },
  returns: v.union(opportunityDoc, v.null()),
  handler: async (ctx, args) => {
    const opportunity = await ctx.db
      .query("opportunities")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .unique();
    if (!opportunity) return null;
    if (opportunity.status !== "published" && opportunity.status !== "closed") {
      return null;
    }
    return opportunity;
  },
});

export const countPublished = query({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const published = await ctx.db
      .query("opportunities")
      .withIndex("by_status", (q) => q.eq("status", "published"))
      .take(1000);
    return published.length;
  },
});

export const create = internalMutation({
  args: opportunityInsertFields,
  returns: v.id("opportunities"),
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("opportunities")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .unique();
    if (existing) {
      throw new ConvexError({
        code: "INVALID_INPUT",
        message: `An opportunity with slug "${args.slug}" already exists.`,
      });
    }

    const now = Date.now();
    const searchText = buildOpportunitySearchText({
      title: args.title,
      organization: args.organization,
      summary: args.summary,
      fieldsOfStudy: args.fieldsOfStudy,
      countries: args.countries,
    });
    const opportunityId = await ctx.db.insert("opportunities", {
      ...args,
      searchText,
      discoveredAt: args.discoveredAt ?? now,
      updatedAt: args.updatedAt ?? now,
    });

    if (args.status === "published") {
      await recomputeAssessmentsForOpportunity(ctx, opportunityId, now);
    }
    return opportunityId;
  },
});

export const update = internalMutation({
  args: {
    id: v.id("opportunities"),
    fields: v.object(opportunityUpdateFields),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const existing = await ctx.db.get(args.id);
    if (!existing) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Opportunity not found.",
      });
    }

    const fields = { ...args.fields };
    if (fields.slug && fields.slug !== existing.slug) {
      const slugOwner = await ctx.db
        .query("opportunities")
        .withIndex("by_slug", (q) => q.eq("slug", fields.slug as string))
        .unique();
      if (slugOwner && slugOwner._id !== args.id) {
        throw new ConvexError({
          code: "INVALID_INPUT",
          message: `An opportunity with slug "${fields.slug}" already exists.`,
        });
      }
    }

    const now = Date.now();
    const next = { ...existing, ...fields };
    const searchText = buildOpportunitySearchText({
      title: next.title,
      organization: next.organization,
      summary: next.summary,
      fieldsOfStudy: next.fieldsOfStudy,
      countries: next.countries,
    });
    const { _id: _ignoredId, _creationTime: _ignoredTime, ...patch } = next;
    await ctx.db.patch(args.id, {
      ...patch,
      searchText,
      updatedAt: fields.updatedAt ?? now,
    });

    if (next.status === "published") {
      await recomputeAssessmentsForOpportunity(ctx, args.id, now);
    }
    return null;
  },
});

export const setStatus = internalMutation({
  args: {
    id: v.id("opportunities"),
    status: opportunityStatus,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const existing = await ctx.db.get(args.id);
    if (!existing) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Opportunity not found.",
      });
    }
    const now = Date.now();
    await ctx.db.patch(args.id, { status: args.status, updatedAt: now });
    if (args.status === "published") {
      await recomputeAssessmentsForOpportunity(ctx, args.id, now);
    }
    return null;
  },
});
