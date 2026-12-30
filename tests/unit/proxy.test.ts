import { NextRequest, NextResponse } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { applySecurityHeaders } from "@/lib/security/headers";
import {
  AUTH_PAGES,
  isProtectedPath,
  matchesPrefix,
  PROTECTED_PREFIXES,
} from "@/lib/security/routes";
import { proxy } from "@/proxy";

afterEach(() => {
  vi.unstubAllEnvs();
});

function request(path: string, headers: Record<string, string> = {}) {
  return new NextRequest(new URL(path, "https://opendoor.example"), {
    headers,
  });
}

const session = { cookie: "better-auth.session_token=test-session" };

describe("proxy redirects", () => {
  it.each(
    PROTECTED_PREFIXES,
  )("redirects signed-out visitors away from %s", (path) => {
    const response = proxy(request(path));
    expect(response.status).toBe(307);
    const location = new URL(response.headers.get("location") ?? "");
    expect(location.pathname).toBe("/sign-in");
    expect(location.searchParams.get("next")).toBe(path);
  });

  it("preserves the query string and adds security and request headers to redirects", () => {
    const response = proxy(
      request("/settings/notifications?tab=email&x=1", {
        "x-request-id": "request-1",
      }),
    );
    const location = new URL(response.headers.get("location") ?? "");
    expect(location.searchParams.get("next")).toBe(
      "/settings/notifications?tab=email&x=1",
    );
    expect(response.headers.get("x-request-id")).toBe("request-1");
    expect(response.headers.get("X-Frame-Options")).toBe("DENY");
  });

  it.each([
    "better-auth.session_token=test-session",
    "__Secure-better-auth.session_token=test-session",
  ])("allows protected pages with session cookie %s", (cookie) => {
    const response = proxy(request("/dashboard", { cookie }));
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it.each(
    AUTH_PAGES,
  )("redirects signed-in visitors from %s to dashboard", (path) => {
    const response = proxy(request(path, session));
    expect(response.headers.get("location")).toBe(
      "https://opendoor.example/dashboard",
    );
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(proxy(request(path)).headers.get("location")).toBeNull();
  });

  it("forwards existing and generated request IDs on public pages", () => {
    const existing = proxy(request("/opportunities", { "x-request-id": "r2" }));
    expect(existing.headers.get("location")).toBeNull();
    expect(existing.headers.get("x-request-id")).toBe("r2");
    expect(existing.headers.get("x-middleware-request-x-request-id")).toBe(
      "r2",
    );

    const generated = proxy(
      request("/", { cookie: "unrelated=value" }),
    ).headers.get("x-request-id");
    expect(generated).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
  });

  it("does not protect similarly named public paths", () => {
    expect(isProtectedPath("/dashboard-preview")).toBe(false);
    expect(matchesPrefix("/dashboard", [])).toBe(false);
  });
});

describe("environment-specific security headers", () => {
  it("adds HSTS only in production and preserves existing response headers", () => {
    vi.stubEnv("NODE_ENV", "development");
    const dev = applySecurityHeaders(NextResponse.next());
    expect(dev.headers.get("Strict-Transport-Security")).toBeNull();

    vi.stubEnv("NODE_ENV", "production");
    const original = NextResponse.next({
      headers: { "x-existing": "keep" },
    });
    const prod = applySecurityHeaders(original);
    expect(prod).toBe(original);
    expect(prod.headers.get("x-existing")).toBe("keep");
    expect(prod.headers.get("Strict-Transport-Security")).toContain(
      "max-age=63072000",
    );
  });
});
