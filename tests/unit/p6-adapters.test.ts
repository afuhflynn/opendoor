import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const memory = vi.hoisted(() => ({
  update: vi.fn(),
  add: vi.fn(),
  search: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("supermemory", () => ({
  Supermemory: class {
    documents = { update: memory.update };
    add = memory.add;
    search = memory.search;
    namespaces = { delete: memory.remove };
  },
}));

import {
  deleteUserMemory,
  retrieveMemoryContext,
  syncProfileMemory,
} from "@/lib/memory/supermemory";
import { sendEmail } from "@/lib/notifications/email";
import {
  deadlineReminderEmail,
  matchDropEmail,
  resetPasswordEmail,
  sourceChangedEmail,
  verifyEmail,
  welcomeEmail,
} from "@/lib/notifications/templates";

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("SUPERMEMORY_API_KEY", "");
  vi.stubEnv("RESEND_API_KEY", "");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Supermemory adapter", () => {
  it("creates, updates, retrieves and deletes a user's namespace", async () => {
    vi.stubEnv("SUPERMEMORY_API_KEY", "test-memory");
    memory.update.mockRejectedValueOnce({ statusCode: 404 });
    memory.add.mockResolvedValue({});
    expect(
      await syncProfileMemory("alice", {
        skills: ["Python"],
        ...({ displayName: "Private Name" } as object),
      }),
    ).toEqual({ status: "synced" });
    expect(memory.add).toHaveBeenCalledWith(
      "opendoor_alice",
      expect.objectContaining({
        id: "profile-summary",
        content: expect.stringContaining("Python"),
      }),
      expect.anything(),
    );
    expect(JSON.stringify(memory.add.mock.calls)).not.toContain("Private Name");

    memory.update.mockResolvedValue({});
    await syncProfileMemory("alice", { skills: ["React"] });
    expect(memory.add).toHaveBeenCalledTimes(1);

    memory.search.mockResolvedValue({
      results: [
        { memory: "Interested in climate", isLatest: true },
        { memory: "Old interest", isLatest: false },
      ],
    });
    expect(await retrieveMemoryContext("alice")).toEqual({
      status: "ok",
      context: ["Interested in climate"],
    });

    memory.remove.mockResolvedValue({});
    expect(await deleteUserMemory("alice")).toEqual({ status: "deleted" });
    expect(memory.remove.mock.calls[0][0]).toBe("opendoor_alice");
  });

  it("degrades without throwing when Supermemory fails", async () => {
    vi.stubEnv("SUPERMEMORY_API_KEY", "test-memory");
    memory.search.mockRejectedValue(new Error("unavailable"));
    memory.remove.mockRejectedValue(new Error("unavailable"));
    expect(await retrieveMemoryContext("alice")).toEqual({
      status: "degraded",
      context: [],
    });
    expect(await deleteUserMemory("alice")).toEqual({ status: "pending" });
  });
});

describe("email templates and Resend", () => {
  it("renders all six templates with plain text and escaped HTML", () => {
    const notice = {
      title: "<script>alert(1)</script>",
      body: "Opportunity update",
      href: "/dashboard#match-drop",
    };
    const templates = [
      verifyEmail({ url: "https://example.org/verify", code: "123456" }),
      resetPasswordEmail("https://example.org/reset"),
      welcomeEmail("Ada"),
      deadlineReminderEmail(notice),
      matchDropEmail(notice),
      sourceChangedEmail(notice),
    ];
    for (const template of templates) {
      expect(template.subject.length).toBeGreaterThan(0);
      expect(template.text.length).toBeGreaterThan(0);
      expect(template.html).not.toContain("<script>");
      expect(template.html).toContain("<a ");
    }
  });

  it("skips without a key and sends with an idempotency key when configured", async () => {
    const fetchMock = vi.fn(async () => Response.json({ id: "email-1" }));
    vi.stubGlobal("fetch", fetchMock);
    const payload = { to: "alice@example.org", ...welcomeEmail("Ada") };
    expect(await sendEmail(payload)).toEqual({
      status: "skipped",
      reason: "not_configured",
    });
    expect(fetchMock).not.toHaveBeenCalled();
    vi.stubEnv("RESEND_API_KEY", "test-resend");
    expect(
      await sendEmail(payload, { idempotencyKey: "welcome-alice" }),
    ).toEqual({ status: "sent", id: "email-1" });
    const options = (
      fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    )[1];
    expect(options.headers).toMatchObject({
      "Idempotency-Key": "welcome-alice",
    });
  });
});
