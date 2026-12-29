import { NextResponse } from "next/server";
import { describe, expect, it } from "vitest";
import { arcjetDenyResponse } from "@/lib/security/deny";
import { applySecurityHeaders } from "@/lib/security/headers";
import {
  isAuthPage,
  isProtectedPath,
  matchesPrefix,
} from "@/lib/security/routes";

describe("security routes", () => {
  it("matches protected prefixes and nested paths", () => {
    expect(isProtectedPath("/dashboard")).toBe(true);
    expect(isProtectedPath("/dashboard/overview")).toBe(true);
    expect(isProtectedPath("/applications/123")).toBe(true);
    expect(isProtectedPath("/")).toBe(false);
    expect(isProtectedPath("/opportunities")).toBe(false);
  });

  it("matches auth pages exactly", () => {
    expect(isAuthPage("/sign-in")).toBe(true);
    expect(isAuthPage("/sign-up")).toBe(true);
    expect(isAuthPage("/sign-in/callback")).toBe(false);
  });

  it("matchesPrefix handles boundaries", () => {
    expect(matchesPrefix("/settings", ["/settings"])).toBe(true);
    expect(matchesPrefix("/settings/notifications", ["/settings"])).toBe(true);
    expect(matchesPrefix("/settings-foo", ["/settings"])).toBe(false);
  });
});

describe("security headers", () => {
  it("applies baseline headers", () => {
    const response = applySecurityHeaders(NextResponse.next());
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Referrer-Policy")).toBe(
      "strict-origin-when-cross-origin",
    );
    expect(response.headers.get("X-Frame-Options")).toBe("DENY");
    expect(response.headers.get("Permissions-Policy")).toContain("camera=()");
    expect(response.headers.get("Cross-Origin-Opener-Policy")).toBe(
      "same-origin",
    );
    expect(
      response.headers.get("Content-Security-Policy-Report-Only"),
    ).toContain("default-src 'self'");
  });
});

describe("arcjet deny mapping", () => {
  function decision(
    flags: Partial<
      Record<
        "rate" | "bot" | "shield" | "email" | "prompt" | "sensitive",
        boolean
      >
    >,
  ) {
    return {
      isDenied: () => true,
      reason: {
        isRateLimit: () => Boolean(flags.rate),
        isBot: () => Boolean(flags.bot),
        isShield: () => Boolean(flags.shield),
        isEmail: () => Boolean(flags.email),
        isPromptInjection: () => Boolean(flags.prompt),
        isSensitiveInfo: () => Boolean(flags.sensitive),
      },
    };
  }

  it("maps rate limit to 429", async () => {
    const res = arcjetDenyResponse(decision({ rate: true }), {
      requestId: "r1",
    });
    expect(res.status).toBe(429);
    expect(res.headers.get("x-request-id")).toBe("r1");
    await expect(res.json()).resolves.toMatchObject({ code: "RATE_LIMITED" });
  });

  it("maps bot/shield to 403", async () => {
    await expect(
      arcjetDenyResponse(decision({ bot: true })).json(),
    ).resolves.toMatchObject({ code: "BOT_DENIED" });
    await expect(
      arcjetDenyResponse(decision({ shield: true })).json(),
    ).resolves.toMatchObject({ code: "SHIELD_DENIED" });
  });

  it("maps prompt injection and sensitive info to 400", async () => {
    const prompt = arcjetDenyResponse(decision({ prompt: true }));
    expect(prompt.status).toBe(400);
    await expect(prompt.json()).resolves.toMatchObject({
      code: "PROMPT_INJECTION_DETECTED",
    });

    const sensitive = arcjetDenyResponse(decision({ sensitive: true }));
    expect(sensitive.status).toBe(400);
    await expect(sensitive.json()).resolves.toMatchObject({
      code: "SENSITIVE_INFO_DETECTED",
    });
  });
});
