import {
  type RenderedEmail,
  resetPasswordEmail,
  verifyEmail,
} from "./templates";

export type EmailPayload = RenderedEmail & { to: string };

export type DeliveryResult =
  | { status: "sent"; id?: string }
  | { status: "skipped"; reason: string }
  | { status: "failed"; reason: string; retryable: boolean };

export function getEmailFromAddress() {
  return process.env.EMAIL_FROM || "OpenDoor <onboarding@resend.dev>";
}

export function getSiteUrl() {
  return process.env.SITE_URL || "http://localhost:3000";
}

export type VerificationEmailTemplateInput = {
  url: string;
  code: string;
  expiresInMinutes?: number;
};

export function verificationEmailTemplate(
  input: VerificationEmailTemplateInput,
) {
  return verifyEmail(input);
}

export function resetPasswordEmailTemplate(url: string) {
  return resetPasswordEmail(url);
}

/** Resend HTTP adapter; safe for both Node and the Convex default runtime. */
export async function sendEmail(
  payload: EmailPayload,
  options: { idempotencyKey?: string } = {},
): Promise<DeliveryResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn(
      JSON.stringify({ event: "email.skipped", reason: "not_configured" }),
    );
    return { status: "skipped", reason: "not_configured" };
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        ...(options.idempotencyKey
          ? { "Idempotency-Key": options.idempotencyKey.slice(0, 256) }
          : {}),
      },
      body: JSON.stringify({
        from: getEmailFromAddress(),
        to: payload.to,
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      console.error(
        JSON.stringify({ event: "email.failed", status: response.status }),
      );
      return {
        status: "failed",
        reason: `resend_${response.status}`,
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
    console.error(JSON.stringify({ event: "email.failed", reason: "network" }));
    return { status: "failed", reason: "network", retryable: true };
  }
}
