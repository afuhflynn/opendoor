import "server-only";

/**
 * HMAC secret for signed tool-approval requests (Phase 5 plan §5.11).
 *
 * AI SDK uses `experimental_toolApprovalSecret` to sign approval requests at
 * issuance and verify the signature when the client replays an approval
 * response, preventing forged human-in-the-loop approvals.
 *
 * Production must set `TOOL_APPROVAL_SECRET` (openssl rand -hex 32). A
 * well-known dev-only fallback keeps local development working without setup;
 * it must never be used outside development.
 */

const DEV_FALLBACK_SECRET =
  "opendoor-dev-only-insecure-approval-secret-do-not-use-in-production";

export function getToolApprovalSecret(): string {
  const configured = process.env.TOOL_APPROVAL_SECRET?.trim();
  if (configured) return configured;

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "TOOL_APPROVAL_SECRET is required in production. Generate one with `openssl rand -hex 32`.",
    );
  }

  return DEV_FALLBACK_SECRET;
}
