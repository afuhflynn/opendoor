import { ConvexError } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

export const DAY_MS = 24 * 60 * 60 * 1000;
export const HOUR_MS = 60 * 60 * 1000;

export function fail(code: string, message: string): never {
  throw new ConvexError({ code, message });
}

export async function isDeletedUser(
  ctx: QueryCtx | MutationCtx,
  userId: string,
) {
  return Boolean(
    await ctx.db
      .query("accountDeletions")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first(),
  );
}

export async function preferencesFor(
  ctx: QueryCtx | MutationCtx,
  userId: string,
) {
  const row = await ctx.db
    .query("notificationPreferences")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
  return {
    emailEnabled: row?.emailEnabled ?? true,
    inAppEnabled: row?.inAppEnabled ?? true,
    telegramEnabled: row?.telegramEnabled ?? false,
    whatsappEnabled: false,
    deadlineLeadDays: row?.deadlineLeadDays ?? [7, 3, 1],
    quietHoursStart: row?.quietHoursStart,
    quietHoursEnd: row?.quietHoursEnd,
    timezone: row?.timezone ?? "UTC",
    unsubscribedAt: row?.unsubscribedAt,
  };
}

export type DeliveryInput = Pick<
  Doc<"notificationDeliveries">,
  "userId" | "key" | "type" | "title" | "body"
> &
  Partial<
    Pick<
      Doc<"notificationDeliveries">,
      "href" | "metadata" | "items" | "channels"
    >
  >;

/** Durable, deduplicated outbox. The dispatcher writes the inbox entry. */
export async function enqueueNotification(
  ctx: MutationCtx,
  input: DeliveryInput,
): Promise<{
  deliveryId: Id<"notificationDeliveries"> | null;
  created: boolean;
}> {
  if (await isDeletedUser(ctx, input.userId)) {
    return { deliveryId: null, created: false };
  }
  const key = `${input.userId}:${input.key}`;
  const existing = await ctx.db
    .query("notificationDeliveries")
    .withIndex("by_key", (q) => q.eq("key", key))
    .unique();
  if (existing) return { deliveryId: existing._id, created: false };
  const now = Date.now();
  const deliveryId = await ctx.db.insert("notificationDeliveries", {
    ...input,
    key,
    title: input.title.slice(0, 240),
    body: input.body.slice(0, 2000),
    status: "pending",
    emailStatus: "pending",
    telegramStatus: "pending",
    attempts: 0,
    // Give the immediate dispatch event a head start before the recovery sweep.
    nextAttemptAt: now + 2 * 60_000,
    createdAt: now,
    updatedAt: now,
  });
  return { deliveryId, created: true };
}

export async function limitAction(
  ctx: MutationCtx,
  userId: string,
  action: string,
  max: number,
  windowMs: number,
) {
  const now = Date.now();
  const key = `${action}:${userId}`;
  const row = await ctx.db
    .query("workflowLimits")
    .withIndex("by_key", (q) => q.eq("key", key))
    .unique();
  if (!row) {
    await ctx.db.insert("workflowLimits", {
      key,
      userId,
      windowStart: now,
      count: 1,
    });
    return;
  }
  if (now - row.windowStart >= windowMs) {
    await ctx.db.patch(row._id, { windowStart: now, count: 1 });
    return;
  }
  if (row.count >= max) {
    fail("RATE_LIMITED", "Too many requests. Please try again shortly.");
  }
  await ctx.db.patch(row._id, { count: row.count + 1 });
}

export function isActiveApplication(stage: Doc<"applications">["stage"]) {
  return (
    stage === "preparing" || stage === "submitted" || stage === "interview"
  );
}

export async function opportunityRecipients(
  ctx: QueryCtx | MutationCtx,
  opportunityId: Id<"opportunities">,
  mode: "watch" | "deadline" = "watch",
) {
  const result = new Map<string, { applicationId?: Id<"applications"> }>();
  const saved = await ctx.db
    .query("savedOpportunities")
    .withIndex("by_opportunity_watchers", (q) =>
      q.eq("opportunityId", opportunityId),
    )
    .collect();
  for (const row of saved) result.set(row.userId, {});

  // applications has no by_opportunity index in the original schema.
  const applications = await ctx.db
    .query("applications")
    .withIndex("by_opportunity", (q) => q.eq("opportunityId", opportunityId))
    .collect();
  for (const app of applications) {
    const active =
      mode === "deadline"
        ? app.stage === "preparing"
        : isActiveApplication(app.stage);
    if (active) {
      result.set(app.userId, { applicationId: app._id });
    } else if (
      app.stage === "rejected" ||
      app.stage === "accepted" ||
      (mode === "deadline" && !active)
    ) {
      // An ended or submitted application no longer needs deadline reminders,
      // unless the user explicitly watches the opportunity.
      const watching = saved.some(
        (row) =>
          row.userId === app.userId &&
          (mode === "deadline" ? row.watchEnabled : true),
      );
      if (!watching) result.delete(app.userId);
    }
  }
  for (const userId of Array.from(result.keys())) {
    if (await isDeletedUser(ctx, userId)) result.delete(userId);
  }
  return result;
}

export async function trackedOpportunityIds(
  ctx: QueryCtx | MutationCtx,
  userId: string,
) {
  const ids = new Set<Id<"opportunities">>();
  const saved = await ctx.db
    .query("savedOpportunities")
    .withIndex("by_user_saved", (q) => q.eq("userId", userId))
    .take(200);
  for (const row of saved) ids.add(row.opportunityId);
  const apps = await ctx.db
    .query("applications")
    .withIndex("by_user_updated", (q) => q.eq("userId", userId))
    .take(200);
  for (const app of apps) {
    if (isActiveApplication(app.stage)) ids.add(app.opportunityId);
  }
  return ids;
}
