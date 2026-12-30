import type { DeliveryResult } from "./email";

/**
 * Photon Beta 2.0 REST adapter (the version that uses PHOTON_API_KEY).
 * https://photon.codes/docs/beta/messaging/telegram.md
 * https://photon.codes/docs/beta/message-delivery/webhook.md
 */
export type ChannelDestination = { spaceId: string; senderId: string };

export interface NotificationChannel<T = ChannelDestination> {
  readonly name: string;
  isConfigured(): boolean;
  send(
    destination: T,
    text: string,
    options?: { idempotencyKey?: string },
  ): Promise<DeliveryResult>;
}

export function isPhotonConfigured() {
  return Boolean(
    process.env.PHOTON_API_KEY &&
      process.env.PHOTON_PROJECT_ID &&
      process.env.PHOTON_WEBHOOK_SECRET,
  );
}

export const telegramChannel: NotificationChannel = {
  name: "telegram",
  isConfigured: isPhotonConfigured,
  async send(destination, text, options = {}) {
    const key = process.env.PHOTON_API_KEY;
    const project = process.env.PHOTON_PROJECT_ID;
    if (!key || !project) {
      return { status: "skipped", reason: "not_configured" };
    }
    if (!destination.spaceId || !destination.senderId) {
      return { status: "skipped", reason: "not_linked" };
    }
    try {
      const response = await fetch(
        "https://api.photon.codes/v1/projects/" +
          encodeURIComponent(project) +
          "/messages",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/json",
            "Photon-Version": "2026-07-01",
            ...(options.idempotencyKey
              ? { "Idempotency-Key": options.idempotencyKey.slice(0, 255) }
              : {}),
          },
          body: JSON.stringify({
            spaceId: destination.spaceId,
            senderId: destination.senderId,
            content: {
              type: "text",
              format: "plain",
              text: text.slice(0, 4000),
            },
          }),
          signal: AbortSignal.timeout(10_000),
        },
      );
      if (!response.ok) {
        console.error(
          JSON.stringify({ event: "photon.failed", status: response.status }),
        );
        return {
          status: "failed",
          reason: `photon_${response.status}`,
          retryable:
            response.status === 429 ||
            response.status === 409 ||
            response.status >= 500,
        };
      }
      const data = (await response.json().catch(() => null)) as {
        id?: string;
      } | null;
      return { status: "sent", ...(data?.id ? { id: data.id } : {}) };
    } catch {
      console.error(
        JSON.stringify({ event: "photon.failed", reason: "network" }),
      );
      return { status: "failed", reason: "network", retryable: true };
    }
  },
};

export async function sha256(value: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function verifyPhotonWebhook(
  rawBody: string,
  headers: Headers,
  now = Date.now(),
) {
  const secret = process.env.PHOTON_WEBHOOK_SECRET;
  const id = headers.get("webhook-id");
  const timestamp = headers.get("webhook-timestamp");
  const signatures = headers.get("webhook-signature");
  if (!secret || !id || !timestamp || !signatures) return false;
  try {
    const seconds = Number(timestamp);
    if (!Number.isFinite(seconds) || Math.abs(now / 1000 - seconds) > 300) {
      return false;
    }
    const encoded = secret.startsWith("whsec_") ? secret.slice(6) : secret;
    const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
    if (bytes.length === 0) return false;
    const key = await crypto.subtle.importKey(
      "raw",
      bytes,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );
    const data = new TextEncoder().encode(`${id}.${timestamp}.${rawBody}`);
    for (const signature of signatures.split(" ")) {
      const [version, value] = signature.split(",");
      if (version !== "v1" || !value) continue;
      try {
        const decoded = Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
        if (await crypto.subtle.verify("HMAC", key, decoded, data)) return true;
      } catch {
        // Ignore malformed signatures and try the remaining ones.
      }
    }
    return false;
  } catch {
    return false;
  }
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function str(value: unknown) {
  return typeof value === "string" ? value : "";
}

export function parsePhotonLinkMessage(payload: unknown) {
  const event = record(payload);
  if (event.type !== "message.received") return null;
  const message = record(record(event.data).object);
  if (message.platform !== "telegram" || message.status !== "received") {
    return null;
  }
  const project = process.env.PHOTON_PROJECT_ID;
  if (project && message.projectId && message.projectId !== project)
    return null;
  const space = record(message.space);
  const sender = record(message.sentBy);
  const receiver = record(message.receivedBy);
  const content = record(message.content);
  if (
    space.kind !== "direct" ||
    sender.kind !== "human" ||
    content.type !== "text" ||
    message.deletedAt
  ) {
    return null;
  }
  const match = str(content.text)
    .trim()
    .match(/^(?:\/start\s+)?(?:LINK[-\s])?([A-F0-9]{12})$/i);
  if (!match) return null;
  const spaceId = str(space.id);
  const senderId = str(receiver.id);
  if (!spaceId || !senderId) return null;
  return {
    code: match[1].toUpperCase(),
    spaceId,
    senderId,
    senderHandle: str(sender.handle).replace(/^@/, ""),
    senderDetails: record(sender.details),
  };
}

export function matchesTelegramHandle(
  requested: string,
  handle: string,
  details: Record<string, unknown>,
) {
  const wanted = requested.replace(/^@/, "").toLowerCase();
  const candidates = [handle, details.username, details.telegramUsername]
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.replace(/^@/, "").toLowerCase());
  return candidates.includes(wanted);
}
