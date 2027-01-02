import { httpRouter } from "convex/server";
import {
  serviceErrorResponse,
  verifyServiceRequest,
} from "../lib/security/service-auth";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { type ActionCtx, httpAction } from "./_generated/server";
import { authComponent, createAuth } from "./auth";

const http = httpRouter();

authComponent.registerRoutes(http, createAuth);

type JsonObject = Record<string, unknown>;

function requireString(body: JsonObject, key: string): string {
  const value = body[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required field: ${key}`);
  }
  return value;
}

function optionalString(body: JsonObject, key: string): string | undefined {
  const value = body[key];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function optionalNumber(body: JsonObject, key: string): number | undefined {
  const value = body[key];
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

/**
 * Wraps a service route with secret verification + JSON error handling.
 * Convex function validators remain the real boundary for payload shape.
 */
function serviceRoute(
  run: (ctx: ActionCtx, body: JsonObject) => Promise<unknown>,
) {
  return httpAction(async (ctx, request) => {
    const auth = verifyServiceRequest(request);
    if (!auth.ok) return serviceErrorResponse(auth);

    let body: JsonObject;
    try {
      body = (await request.json()) as JsonObject;
    } catch {
      return Response.json(
        { ok: false, error: "INVALID_JSON", message: "Body must be JSON." },
        { status: 400 },
      );
    }

    try {
      const data = await run(ctx, body);
      return Response.json({ ok: true, data });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Service error";
      console.error("[service] route failed", message);
      return Response.json(
        { ok: false, error: "SERVICE_ERROR", message },
        { status: 500 },
      );
    }
  });
}

http.route({
  path: "/service/jobs/create",
  method: "POST",
  handler: serviceRoute(async (ctx, body) => {
    const sourceUrl = requireString(body, "sourceUrl");
    const kind = optionalString(body, "kind") as
      | "url"
      | "search"
      | "deep_research"
      | "watch_refresh"
      | undefined;
    const userId = optionalString(body, "userId");
    const jobId = await ctx.runMutation(
      internal.ingestion.createJobForService,
      { sourceUrl, kind, userId },
    );
    return { jobId };
  }),
});

http.route({
  path: "/service/jobs/get",
  method: "POST",
  handler: serviceRoute(async (ctx, body) => {
    const jobId = requireString(body, "jobId") as Id<"ingestionJobs">;
    return await ctx.runQuery(internal.ingestion.getJobInternal, { jobId });
  }),
});

http.route({
  path: "/service/jobs/update",
  method: "POST",
  handler: serviceRoute(async (ctx, body) => {
    const jobId = requireString(body, "jobId") as Id<"ingestionJobs">;
    const status = requireString(body, "status") as
      | "queued"
      | "scraping"
      | "extracting"
      | "validating"
      | "needs_review"
      | "published"
      | "failed";
    await ctx.runMutation(internal.ingestion.updateJob, {
      jobId,
      status,
      error: optionalString(body, "error"),
      opportunityId: optionalString(body, "opportunityId") as
        | Id<"opportunities">
        | undefined,
      inngestRunId: optionalString(body, "inngestRunId"),
    });
    return { updated: true };
  }),
});

http.route({
  path: "/service/jobs/fail",
  method: "POST",
  handler: serviceRoute(async (ctx, body) => {
    const jobId = requireString(body, "jobId") as Id<"ingestionJobs">;
    const error = requireString(body, "error");
    await ctx.runMutation(internal.ingestion.failJob, { jobId, error });
    return { failed: true };
  }),
});

http.route({
  path: "/service/opportunities/dedupe",
  method: "POST",
  handler: serviceRoute(async (ctx, body) => {
    return await ctx.runQuery(internal.ingestion.findDuplicate, {
      canonicalUrl: requireString(body, "canonicalUrl"),
      title: optionalString(body, "title") ?? "",
      organization: optionalString(body, "organization") ?? "",
      deadlineAt: optionalNumber(body, "deadlineAt"),
    });
  }),
});

http.route({
  path: "/service/opportunities/publish",
  method: "POST",
  handler: serviceRoute(async (ctx, body) => {
    // Payload is validated by the publish mutation's Convex validators.
    const opportunityId = await ctx.runMutation(
      internal.ingestion.publish,
      body as never,
    );
    return { opportunityId };
  }),
});

http.route({
  path: "/service/review/list",
  method: "POST",
  handler: serviceRoute(async (ctx, body) => {
    const limit = optionalNumber(body, "limit");
    return await ctx.runQuery(internal.review.listNeedsReviewInternal, {
      limit,
    });
  }),
});

http.route({
  path: "/service/quota/consume",
  method: "POST",
  handler: serviceRoute(async (ctx, body) => {
    const period = requireString(body, "period") as "day" | "month";
    return await ctx.runMutation(internal.research.consumeQuota, {
      key: requireString(body, "key"),
      period,
      cost: optionalNumber(body, "cost") ?? 1,
    });
  }),
});

http.route({
  path: "/service/matches/top",
  method: "POST",
  handler: serviceRoute(async (ctx, body) => {
    return await ctx.runQuery(internal.service.getTopMatchesForUser, {
      userId: requireString(body, "userId"),
      limit: optionalNumber(body, "limit"),
    });
  }),
});

http.route({
  path: "/service/matches/recompute-user",
  method: "POST",
  handler: serviceRoute(async (ctx, body) => {
    return await ctx.runMutation(internal.service.recomputeForUser, {
      userId: requireString(body, "userId"),
    });
  }),
});

http.route({
  path: "/service/matches/recompute-opportunity",
  method: "POST",
  handler: serviceRoute(async (ctx, body) => {
    return await ctx.runMutation(internal.service.recomputeForOpportunity, {
      opportunityId: requireString(
        body,
        "opportunityId",
      ) as Id<"opportunities">,
    });
  }),
});

http.route({
  path: "/service/profiles/completed",
  method: "POST",
  handler: serviceRoute(async (ctx, body) => {
    return await ctx.runQuery(internal.service.listCompletedProfiles, {
      limit: optionalNumber(body, "limit"),
    });
  }),
});

http.route({
  path: "/service/watch/due",
  method: "POST",
  handler: serviceRoute(async (ctx, body) => {
    return await ctx.runQuery(internal.service.listDueWatchSources, {
      limit: optionalNumber(body, "limit"),
    });
  }),
});

http.route({
  path: "/service/watch/record",
  method: "POST",
  handler: serviceRoute(async (ctx, body) => {
    const rawFields = Array.isArray(body.changedFields)
      ? body.changedFields
      : undefined;
    const changedFields = rawFields?.map((f) => {
      const rec = (f ?? {}) as Record<string, unknown>;
      return {
        field: String(rec.field ?? "unknown"),
        previous: typeof rec.previous === "string" ? rec.previous : undefined,
        current: typeof rec.current === "string" ? rec.current : undefined,
        summary: String(rec.summary ?? "Changed"),
      };
    });
    return await ctx.runMutation(internal.service.recordWatchCheck, {
      sourceId: requireString(body, "sourceId") as Id<"opportunitySources">,
      contentHash: optionalString(body, "contentHash"),
      changed: body.changed === true,
      changeSummary: optionalString(body, "changeSummary"),
      changedFields,
    });
  }),
});

http.route({
  path: "/service/notifications/create",
  method: "POST",
  handler: serviceRoute(async (ctx, body) => {
    const type = requireString(body, "type") as
      | "deadline_soon"
      | "new_match"
      | "source_changed"
      | "match_drop_ready"
      | "onboarding_followup"
      | "system";
    return await ctx.runMutation(internal.service.createNotificationInternal, {
      userId: requireString(body, "userId"),
      type,
      title: requireString(body, "title"),
      body: requireString(body, "body"),
      href: optionalString(body, "href"),
      dedupeKey: optionalString(body, "dedupeKey"),
    });
  }),
});

http.route({
  path: "/service/notifications/pending",
  method: "POST",
  handler: serviceRoute(async (ctx, body) => {
    const limit = optionalNumber(body, "limit");
    return await ctx.runQuery(internal.service.listNotificationsForDispatch, {
      limit,
    });
  }),
});

http.route({
  path: "/service/notifications/dispatch-context",
  method: "POST",
  handler: serviceRoute(async (ctx, body) => {
    const notificationId = requireString(
      body,
      "notificationId",
    ) as Id<"notifications">;
    return await ctx.runAction(
      internal.notificationDispatch.getDispatchContext,
      {
        notificationId,
      },
    );
  }),
});

http.route({
  path: "/service/notifications/mark-delivery",
  method: "POST",
  handler: serviceRoute(async (ctx, body) => {
    return await ctx.runMutation(internal.service.markNotificationDelivery, {
      notificationId: requireString(
        body,
        "notificationId",
      ) as Id<"notifications">,
      channel: requireString(body, "channel") as "email" | "photon",
      status: requireString(body, "status") as
        | "pending"
        | "sent"
        | "skipped"
        | "failed",
      reason: optionalString(body, "reason"),
    });
  }),
});

export default http;
