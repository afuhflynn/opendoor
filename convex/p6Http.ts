import type { HttpRouter } from "convex/server";
import {
  parsePhotonLinkMessage,
  sha256,
  telegramChannel,
  verifyPhotonWebhook,
} from "../lib/notifications/photon";
import {
  serviceErrorResponse,
  verifyServiceRequest,
} from "../lib/security/service-auth";
import { internal } from "./_generated/api";
import { type ActionCtx, httpAction } from "./_generated/server";

type Body = Record<string, unknown>;
type Handler = (ctx: ActionCtx, body: Body) => Promise<unknown>;

// Convex validators enforce the shape of every forwarded argument.
const arg = (body: Body) => body as never;

const routes: Record<string, Handler> = {
  enqueue: (ctx, b) => ctx.runMutation(internal.delivery.enqueue, arg(b)),
  recordInbox: (ctx, b) =>
    ctx.runMutation(internal.delivery.recordInbox, arg(b)),
  prepareChannel: (ctx, b) =>
    ctx.runMutation(internal.delivery.prepareChannel, arg(b)),
  markChannel: (ctx, b) =>
    ctx.runMutation(internal.delivery.markChannel, arg(b)),
  finish: (ctx, b) => ctx.runMutation(internal.delivery.finish, arg(b)),
  claimPending: (ctx, b) =>
    ctx.runMutation(internal.delivery.claimPending, arg(b)),
  scanDeadlines: (ctx, b) =>
    ctx.runMutation(internal.delivery.scanDeadlines, arg(b)),
  matchDropState: (ctx, b) =>
    ctx.runQuery(internal.delivery.matchDropState, arg(b)),
  createMatchDrop: (ctx, b) =>
    ctx.runMutation(internal.delivery.createMatchDrop, arg(b)),
  dueMatchDrops: (ctx, b) =>
    ctx.runMutation(internal.delivery.dueMatchDrops, arg(b)),
  watchSelectDue: (ctx, b) => ctx.runQuery(internal.watch.selectDue, arg(b)),
  watchClaim: (ctx, b) => ctx.runMutation(internal.watch.claim, arg(b)),
  watchFailure: (ctx, b) =>
    ctx.runMutation(internal.watch.recordFailure, arg(b)),
  watchRecord: (ctx, b) => ctx.runMutation(internal.watch.record, arg(b)),
};

export function registerP6Routes(http: HttpRouter) {
  http.route({
    path: "/service/p6",
    method: "POST",
    handler: httpAction(async (ctx, request) => {
      const auth = verifyServiceRequest(request);
      if (!auth.ok) return serviceErrorResponse(auth);
      let payload: { operation?: unknown; data?: unknown };
      try {
        payload = await request.json();
      } catch {
        return Response.json(
          { ok: false, message: "Body must be JSON." },
          { status: 400 },
        );
      }
      if (
        !payload ||
        typeof payload.operation !== "string" ||
        !Object.hasOwn(routes, payload.operation) ||
        !payload.data ||
        typeof payload.data !== "object" ||
        Array.isArray(payload.data)
      ) {
        return Response.json(
          { ok: false, message: "Invalid service operation." },
          { status: 400 },
        );
      }
      try {
        const data = await routes[payload.operation](ctx, payload.data as Body);
        return Response.json({ ok: true, data });
      } catch {
        console.error(
          JSON.stringify({
            event: "p6.service.failed",
            operation: payload.operation,
          }),
        );
        return Response.json(
          { ok: false, message: "Service operation failed." },
          { status: 500 },
        );
      }
    }),
  });

  http.route({
    path: "/photon/webhook",
    method: "POST",
    handler: httpAction(async (ctx, request) => {
      if (!process.env.PHOTON_WEBHOOK_SECRET) {
        return new Response("Photon is not configured.", { status: 503 });
      }
      const raw = await request.text();
      if (raw.length > 256_000) {
        return new Response("Payload too large.", { status: 413 });
      }
      if (!(await verifyPhotonWebhook(raw, request.headers))) {
        return new Response("Invalid signature.", { status: 401 });
      }
      let payload: unknown;
      try {
        payload = JSON.parse(raw);
      } catch {
        return new Response("Invalid JSON.", { status: 400 });
      }
      const message = parsePhotonLinkMessage(payload);
      if (!message) return new Response(null, { status: 204 });
      const username =
        typeof message.senderDetails.username === "string"
          ? message.senderDetails.username
          : undefined;
      const result = await ctx.runMutation(
        internal.notificationSettings.completeTelegramLink,
        {
          codeHash: await sha256(message.code),
          spaceId: message.spaceId,
          senderId: message.senderId,
          handle: message.senderHandle,
          ...(username ? { username } : {}),
        },
      );
      if (result.linked) {
        await telegramChannel.send(
          { spaceId: message.spaceId, senderId: message.senderId },
          "Telegram is now linked to your OpenDoor account. You can change or disconnect notifications in OpenDoor settings.",
          {
            idempotencyKey: `link-${String(request.headers.get("webhook-id"))}`,
          },
        );
      } else if (result.reason === "already_linked") {
        await telegramChannel.send(
          { spaceId: message.spaceId, senderId: message.senderId },
          "This Telegram chat is already linked to another OpenDoor account.",
        );
      }
      return new Response(null, { status: 204 });
    }),
  });
}
