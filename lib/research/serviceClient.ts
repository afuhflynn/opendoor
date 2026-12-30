/**
 * Server-side client for Convex HTTP service endpoints (BUILD_PLAN §3.2).
 * Used by Inngest functions; never imported by client components.
 */

const CONVEX_HTTP_BASE =
  process.env.CONVEX_HTTP_URL ??
  process.env.NEXT_PUBLIC_CONVEX_SITE_URL ??
  process.env.CONVEX_SITE_URL ??
  "";

export class ServiceCallError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ServiceCallError";
    this.status = status;
  }
}

export async function serviceCall<T>(
  path: string,
  body: Record<string, unknown>,
): Promise<T> {
  if (!CONVEX_HTTP_BASE) {
    throw new ServiceCallError(
      "Convex HTTP base URL is not configured (NEXT_PUBLIC_CONVEX_SITE_URL).",
      503,
    );
  }
  const secret = process.env.SERVICE_SECRET ?? "";
  const response = await fetch(`${CONVEX_HTTP_BASE}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-service-secret": secret,
    },
    body: JSON.stringify(body),
  });

  const json = (await response.json().catch(() => null)) as {
    ok?: boolean;
    data?: T;
    message?: string;
  } | null;

  if (!response.ok || !json?.ok) {
    throw new ServiceCallError(
      json?.message ?? `Service call ${path} failed (${response.status}).`,
      response.status,
    );
  }
  return json.data as T;
}
