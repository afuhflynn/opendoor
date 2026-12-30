import { describe, expect, it } from "vitest";
import { arcjetDenyResponse } from "@/lib/security/deny";

function decision(...flags: string[]) {
  return {
    isDenied: () => true,
    reason: {
      isRateLimit: () => flags.includes("rate"),
      isBot: () => flags.includes("bot"),
      isShield: () => flags.includes("shield"),
      isEmail: () => flags.includes("email"),
    },
  };
}

describe("Arcjet deny mapping edge cases", () => {
  it("maps rejected email addresses to 400", async () => {
    const response = arcjetDenyResponse(decision("email"), {
      requestId: "email-request",
    });
    expect(response.status).toBe(400);
    expect(response.headers.get("x-request-id")).toBe("email-request");
    expect(response.headers.get("content-type")).toContain("application/json");
    await expect(response.json()).resolves.toEqual({
      error: "Invalid email address.",
      code: "INVALID_EMAIL",
    });
  });

  it("returns a generic 403 when no recognized reason is available", async () => {
    const response = arcjetDenyResponse({
      isDenied: () => true,
      reason: {},
    });
    expect(response.status).toBe(403);
    expect(response.headers.has("x-request-id")).toBe(false);
    await expect(response.json()).resolves.toEqual({
      error: "Request denied.",
      code: "DENIED",
    });
  });

  it.each([
    [["rate", "bot", "shield"], 429, "RATE_LIMITED"],
    [["bot", "shield", "email"], 403, "BOT_DENIED"],
    [["shield", "email"], 403, "SHIELD_DENIED"],
  ] as const)("uses deterministic precedence for combined reasons %j", async (flags, status, code) => {
    const response = arcjetDenyResponse(decision(...flags));
    expect(response.status).toBe(status);
    await expect(response.json()).resolves.toMatchObject({ code });
  });

  it("omits the request ID header when the supplied ID is empty", () => {
    const response = arcjetDenyResponse(decision(), { requestId: "" });
    expect(response.status).toBe(403);
    expect(response.headers.has("x-request-id")).toBe(false);
  });
});
