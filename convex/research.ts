import { ConvexError, v } from "convex/values";
import { internalMutation, query } from "./_generated/server";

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
    const bucket = periodBucket(args.period);
    const cap = capFor(args.period);
    const existing = await ctx.db
      .query("researchQuota")
      .withIndex("by_key_period", (q) =>
        q.eq("key", args.key).eq("period", bucket),
      )
      .unique();

    const current = existing?.count ?? 0;
    const next = current + args.cost;
    if (next > cap) {
      throw new ConvexError({
        code: "RATE_LIMITED",
        message: `Research budget exhausted for ${args.period}.`,
      });
    }

    const now = Date.now();
    if (existing) {
      await ctx.db.patch(existing._id, { count: next, updatedAt: now });
    } else {
      await ctx.db.insert("researchQuota", {
        key: args.key,
        period: bucket,
        count: next,
        updatedAt: now,
      });
    }
    return { count: next, cap, remaining: Math.max(0, cap - next) };
  },
});
