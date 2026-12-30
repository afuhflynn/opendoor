/**
 * Service-to-service auth for Convex HTTP action endpoints (BUILD_PLAN §3.2).
 *
 * Inngest and other server workers call convex/http.ts routes with a shared
 * secret in `x-service-secret`. The comparison is constant-time and runtime
 * agnostic (works in the Convex JS runtime and Node).
 */

export const SERVICE_SECRET_HEADER = "x-service-secret";

export function getServiceSecret(): string {
  return process.env.SERVICE_SECRET ?? "";
}

/** Constant-time string equality without node:crypto. */
export function constantTimeEqual(a: string, b: string): boolean {
  const length = Math.max(a.length, b.length);
  let mismatch = a.length === b.length ? 0 : 1;
  for (let i = 0; i < length; i += 1) {
    const ca = i < a.length ? a.charCodeAt(i) : 0;
    const cb = i < b.length ? b.charCodeAt(i) : 0;
    mismatch |= ca ^ cb;
  }
  return mismatch === 0;
}

export type ServiceAuthResult =
  | { ok: true }
  | { ok: false; status: 401 | 503; message: string };

export function verifyServiceRequest(request: Request): ServiceAuthResult {
  const secret = getServiceSecret();
  if (!secret) {
    return {
      ok: false,
      status: 503,
      message: "SERVICE_SECRET is not configured on the server.",
    };
  }
  const provided = request.headers.get(SERVICE_SECRET_HEADER) ?? "";
  if (!provided || !constantTimeEqual(provided, secret)) {
    return { ok: false, status: 401, message: "Invalid service credentials." };
  }
  return { ok: true };
}

/** JSON error response for rejected service calls. */
export function serviceErrorResponse(result: {
  status: number;
  message: string;
}): Response {
  return Response.json(
    { ok: false, error: "SERVICE_UNAUTHORIZED", message: result.message },
    { status: result.status },
  );
}
