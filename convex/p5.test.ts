import rateLimiterTest from "@convex-dev/rate-limiter/test";
import type { UIMessage } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { convexTest } from "convex-test";
import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import type { ChatDb } from "../lib/ai/chat-handler";
import { createChatHandler } from "../lib/ai/chat-handler";
import { collectCitations, storedToUIMessage } from "../lib/contracts/copilot";
import type { ChatDecision } from "../lib/security/chat-protection";
import { api } from "./_generated/api";
import * as copilot from "./copilot";
import schema from "./schema";

const modules = {
  "./_generated/api.ts": async () => ({}),
  "./copilot.ts": async () => copilot,
};

const usage = {
  inputTokens: {
    total: 10,
    noCache: 10,
    cacheRead: undefined,
    cacheWrite: undefined,
  },
  outputTokens: { total: 10, text: 10, reasoning: undefined },
};

type Step =
  | { tools: { name: string; input: Record<string, unknown> }[] }
  | { text: string }
  | { error: true };

let callCounter = 0;

function mockModel(steps: Step[]) {
  let index = 0;
  return new MockLanguageModelV4({
    doStream: async () => {
      const step = steps[index++] ?? { text: "Done." };
      if ("error" in step) throw new Error("provider unavailable");
      const chunks: unknown[] = [{ type: "stream-start", warnings: [] }];
      if ("tools" in step) {
        for (const tool of step.tools) {
          chunks.push({
            type: "tool-call",
            toolCallId: "call-" + ++callCounter,
            toolName: tool.name,
            input: JSON.stringify(tool.input),
          });
        }
      } else {
        chunks.push(
          { type: "text-start", id: "text" },
          { type: "text-delta", id: "text", delta: step.text },
          { type: "text-end", id: "text" },
        );
      }
      chunks.push({
        type: "finish",
        finishReason: {
          unified: "tools" in step ? "tool-calls" : "stop",
          raw: undefined,
        },
        usage,
      });
      return {
        stream: new ReadableStream({
          start(controller) {
            for (const chunk of chunks) controller.enqueue(chunk);
            controller.close();
          },
        }),
      };
    },
    doGenerate: async () => ({
      content: [{ type: "text", text: "Technology fellowships" }],
      finishReason: { unified: "stop", raw: undefined },
      usage,
      warnings: [],
    }),
  } as ConstructorParameters<typeof MockLanguageModelV4>[0]);
}

function decision(
  kind: "allow" | "rate" | "injection" | "bot" | "error" | "dry" = "allow",
): ChatDecision {
  return {
    isDenied: () => kind === "rate" || kind === "injection" || kind === "bot",
    isErrored: () => kind === "error",
    reason: {
      reset: 120,
      isRateLimit: () => kind === "rate",
      isPromptInjection: () => kind === "injection",
      isBot: () => kind === "bot",
    },
    results:
      kind === "dry"
        ? [
            {
              state: "DRY_RUN",
              conclusion: "DENY",
              reason: { type: "PROMPT_INJECTION" },
            },
          ]
        : [],
  };
}

async function setup() {
  const t = convexTest(schema, modules);
  rateLimiterTest.register(t, "rateLimiter");
  const alice = t.withIdentity({ subject: "alice" });
  const bob = t.withIdentity({ subject: "bob" });

  const opportunityId = await t.run(async (ctx) => {
    const now = Date.now();
    const id = await ctx.db.insert("opportunities", {
      slug: "tech-fellowship",
      title: "Technology Fellowship",
      organization: "Example Foundation",
      category: "fellowship",
      summary: "A fully funded technology fellowship.",
      description: "A fully funded technology fellowship for Cameroonians.",
      locationScope: "africa",
      countries: ["Cameroon"],
      workModes: ["remote"],
      fundingType: "fully_funded",
      fundingDetails: "Travel and stipend",
      benefits: ["Stipend"],
      requiredDocuments: ["CV"],
      educationLevels: ["undergraduate"],
      fieldsOfStudy: ["Computer Science"],
      nationalityRules: { scope: "list", countries: ["Cameroon"] },
      deadlineType: "fixed",
      deadlineAt: now + 5 * 86_400_000,
      applicationUrl: "https://example.org/apply",
      instructions: "Apply online.",
      status: "published",
      verificationStatus: "verified",
      discoveredAt: now,
      updatedAt: now,
      isDemo: false,
      searchText: "Technology Fellowship Cameroon",
    });
    const sourceId = await ctx.db.insert("opportunitySources", {
      opportunityId: id,
      url: "https://example.org/fellowship",
      canonicalUrl: "https://example.org/fellowship",
      sourceType: "official",
      publisherDomain: "example.org",
      title: "Official fellowship notice",
      contentHash: "hash",
      evidence: [
        {
          field: "funding",
          value: "fully funded",
          quote: "The fellowship covers travel and a stipend.",
          sourceUrl: "https://example.org/fellowship",
        },
      ],
      capturedAt: now,
      checkIntervalHours: 24,
      verificationStatus: "verified",
    });
    await ctx.db.patch(id, { sourceId });
    await ctx.db.insert("profiles", {
      userId: "alice",
      displayName: "Alice Private",
      countryOfResidence: "Cameroon",
      nationality: "Cameroon",
      dateOfBirth: "2000-01-01",
      educationLevel: "undergraduate",
      fieldOfStudy: "Computer Science",
      skills: [],
      interests: ["Technology"],
      careerGoals: "Software engineering",
      entrepreneurshipInterests: [],
      preferredCategories: [],
      preferredFunding: [],
      preferredLocations: [],
      preferredWorkModes: [],
      createdAt: now,
      updatedAt: now,
    });
    return id;
  });

  const db = {
    query: (ref: never, args: never) => alice.query(ref, args),
    mutation: (ref: never, args: never) => alice.mutation(ref, args),
  } as unknown as ChatDb;

  let authenticated = true;
  let protection = decision();
  let chain: MockLanguageModelV4[] = [];
  let mode: "LIVE" | "DRY_RUN" = "LIVE";
  const protect = vi.fn(async () => protection);
  const scheduled: (() => Promise<void>)[] = [];
  const web = vi.fn(async (_userId: string, client: ChatDb, query: string) => {
    const searchId = await client.mutation(api.copilot.queueWebSearch, {
      query,
    });
    return { searchId: String(searchId), status: "queued" };
  });

  const handler = createChatHandler({
    authenticate: async () =>
      authenticated
        ? { status: "ok", userId: "alice", db }
        : { status: "unauthenticated" },
    protector: {
      enabled: true,
      get mode() {
        return mode;
      },
      protect,
    } as never,
    models: (task = "chat") =>
      (task === "title" ? chain.slice(-1) : chain).map((model, i) => ({
        id: "model-" + i + ":free",
        provider: "test",
        model,
      })),
    queueWebSearch: web,
    memory: async () => null,
    schedule: (task) => {
      scheduled.push(task);
    },
    firstTokenTimeoutMs: 1000,
  });

  async function send(body: Record<string, unknown>) {
    const response = await handler(
      new NextRequest("http://localhost:3000/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
    );
    const text = await response.text();
    return {
      status: response.status,
      text,
      threadId: response.headers.get("x-research-thread-id"),
    };
  }

  async function load(threadId: string): Promise<UIMessage[]> {
    const data = await alice.query(api.copilot.getThread, { threadId });
    return data?.messages.map(storedToUIMessage) ?? [];
  }

  return {
    t,
    alice,
    bob,
    opportunityId,
    send,
    load,
    protect,
    web,
    setModels(...models: MockLanguageModelV4[]) {
      chain = models;
    },
    setProtection(value: ChatDecision) {
      protection = value;
    },
    setMode(value: "LIVE" | "DRY_RUN") {
      mode = value;
    },
    signOut() {
      authenticated = false;
    },
    async flush() {
      while (scheduled.length) await scheduled.shift()?.();
    },
  };
}

let messageCounter = 0;
function message(text: string, threadId?: string | null) {
  return {
    action: "message",
    ...(threadId ? { threadId } : {}),
    message: { id: "user-" + ++messageCounter, role: "user", text },
  };
}

describe("P5 Research Copilot", () => {
  it("streams a cited answer, calls multiple tools, and reloads the saved thread", async () => {
    const s = await setup();
    const model = mockModel([
      {
        tools: [
          {
            name: "searchOpportunities",
            input: { query: "technology fellowship" },
          },
          {
            name: "checkMyEligibility",
            input: { opportunityId: s.opportunityId },
          },
        ],
      },
      { text: "The Technology Fellowship is fully funded. [S1]" },
    ]);
    s.setModels(model, mockModel([]));

    const response = await s.send(
      message("Find fully funded tech fellowships"),
    );
    expect(response.status).toBe(200);
    expect(response.text).toContain("text-delta");
    expect(response.threadId).toBeTruthy();
    const threadId = response.threadId as string;

    const saved = await s.load(threadId);
    expect(saved.map((m) => m.role)).toEqual(["user", "assistant"]);
    expect(
      saved[1]?.parts.some((p) => p.type === "tool-searchOpportunities"),
    ).toBe(true);
    expect(
      saved[1]?.parts.some((p) => p.type === "tool-checkMyEligibility"),
    ).toBe(true);
    expect(collectCitations(saved)[0]?.url).toBe(
      "https://example.org/fellowship",
    );

    expect(s.protect).toHaveBeenCalledTimes(1);
    const prompt = JSON.stringify(model.doStreamCalls[0]?.prompt);
    expect(prompt).toContain("untrusted");
    expect(prompt).not.toContain("Alice Private");
    expect(prompt).not.toContain("2000-01-01");

    const before = await s.alice.query(api.copilot.listThreads, {});
    expect(before[0]?.title).toBe("Find fully funded tech fellowships");
    await s.flush();
    const after = await s.alice.query(api.copilot.listThreads, {});
    expect(after[0]?.title).toBe("Technology fellowships");
  });

  it("only performs a saved write after the user approves it", async () => {
    const s = await setup();
    s.setModels(
      mockModel([
        {
          tools: [
            {
              name: "saveOpportunity",
              input: { opportunityId: s.opportunityId },
            },
          ],
        },
        { text: "Saved." },
      ]),
    );
    const first = await s.send(message("Save the Technology Fellowship"));
    const threadId = first.threadId as string;
    let saved = await s.load(threadId);
    const part = saved[1]?.parts.find((p) => p.type === "tool-saveOpportunity");
    expect(part?.state).toBe("approval-requested");
    expect(
      await s.t.run((ctx) => ctx.db.query("savedOpportunities").collect()),
    ).toHaveLength(0);

    const approvalId =
      part && "approval" in part
        ? String((part.approval as { id: string }).id)
        : "";

    const forged = await s.send({
      action: "approval",
      threadId,
      approval: { id: "forged-approval", approved: true },
    });
    expect(forged.status).toBe(400);

    const approved = await s.send({
      action: "approval",
      threadId,
      approval: { id: approvalId, approved: true },
    });
    expect(approved.status).toBe(200);
    expect(
      await s.t.run((ctx) => ctx.db.query("savedOpportunities").collect()),
    ).toHaveLength(1);
    saved = await s.load(threadId);
    expect(saved).toHaveLength(2);
    expect(
      saved[1]?.parts.find((p) => p.type === "tool-saveOpportunity"),
    ).toMatchObject({
      state: "output-available",
    });

    const replay = await s.send({
      action: "approval",
      threadId,
      approval: { id: approvalId, approved: true },
    });
    expect(replay.status).toBe(400);
  });

  it("respects a declined application and allows approving later application tasks", async () => {
    const s = await setup();
    const model = mockModel([
      {
        tools: [
          {
            name: "createApplication",
            input: { opportunityId: s.opportunityId },
          },
        ],
      },
      { text: "I did not create the application." },
      {
        tools: [
          {
            name: "createApplication",
            input: { opportunityId: s.opportunityId },
          },
        ],
      },
      { text: "Application started." },
    ]);
    s.setModels(model);
    const first = await s.send(message("Start an application"));
    const threadId = first.threadId as string;

    async function pendingId() {
      const saved = await s.load(threadId);
      const parts = saved[saved.length - 1]?.parts ?? [];
      const part = parts.find(
        (p) => "state" in p && p.state === "approval-requested",
      ) as unknown as { approval: { id: string } } | undefined;
      return part?.approval.id ?? "";
    }

    await s.send({
      action: "approval",
      threadId,
      approval: { id: await pendingId(), approved: false },
    });
    expect(
      await s.t.run((ctx) => ctx.db.query("applications").collect()),
    ).toHaveLength(0);

    await s.send(message("Please start the application now", threadId));
    await s.send({
      action: "approval",
      threadId,
      approval: { id: await pendingId(), approved: true },
    });
    const applications = await s.t.run((ctx) =>
      ctx.db.query("applications").collect(),
    );
    expect(applications).toHaveLength(1);
    const applicationId = applications[0]?._id;

    s.setModels(
      mockModel([
        {
          tools: [
            {
              name: "addApplicationTask",
              input: { applicationId, title: "Prepare CV", type: "document" },
            },
          ],
        },
        { text: "Task added." },
      ]),
    );
    // Use two models? The title task is only for the first turn.
    await s.send(message("Add a task to prepare my CV", threadId));
    expect(
      await s.t.run((ctx) => ctx.db.query("applicationTasks").collect()),
    ).toHaveLength(0);
    await s.send({
      action: "approval",
      threadId,
      approval: { id: await pendingId(), approved: true },
    });
    const tasks = await s.t.run((ctx) =>
      ctx.db.query("applicationTasks").collect(),
    );
    expect(tasks.map((task) => task.title)).toEqual(["Prepare CV"]);
  });

  it("enforces authentication and thread ownership", async () => {
    const s = await setup();
    const threadId = await s.alice.mutation(api.copilot.createThread, {});
    expect(await s.bob.query(api.copilot.getThread, { threadId })).toBeNull();
    await expect(
      s.bob.mutation(api.copilot.renameThread, { threadId, title: "Taken" }),
    ).rejects.toThrow();
    await expect(
      s.bob.mutation(api.copilot.deleteThread, { threadId }),
    ).rejects.toThrow();
    await expect(
      s.bob.mutation(api.copilot.beginTurn, {
        threadId,
        lockId: "bob",
        kind: "message",
        messageId: "m1",
        text: "Hello",
      }),
    ).rejects.toThrow();

    await s.alice.mutation(api.copilot.renameThread, {
      threadId,
      title: "My research",
    });
    await s.alice.mutation(api.copilot.setGeneratedTitle, {
      threadId,
      title: "Automatic title",
    });
    expect(
      (await s.alice.query(api.copilot.getThread, { threadId }))?.thread.title,
    ).toBe("My research");
    await s.alice.mutation(api.copilot.deleteThread, { threadId });
    expect(await s.alice.query(api.copilot.getThread, { threadId })).toBeNull();

    s.signOut();
    const response = await s.send(message("Hello"));
    expect(response.status).toBe(401);
    expect(s.protect).not.toHaveBeenCalled();
  });

  it.each([
    ["rate", 429, "RATE_LIMITED"],
    ["injection", 400, "PROMPT_INJECTION_DETECTED"],
    ["bot", 403, "BOT_DENIED"],
  ] as const)("blocks %s decisions before saving messages", async (kind, status, code) => {
    const s = await setup();
    const model = mockModel([{ text: "Should not run" }]);
    s.setModels(model);
    s.setProtection(decision(kind));
    const response = await s.send(message("Test message"));
    expect(response.status).toBe(status);
    expect(JSON.parse(response.text).code).toBe(code);
    expect(model.doStreamCalls).toHaveLength(0);
    expect(await s.alice.query(api.copilot.listThreads, {})).toHaveLength(0);
  });

  it("logs dry-run matches without storing or logging the prompt", async () => {
    const s = await setup();
    s.setMode("DRY_RUN");
    s.setProtection(decision("dry"));
    s.setModels(mockModel([{ text: "Answer." }]));
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    try {
      const response = await s.send(message("private research question"));
      expect(response.status).toBe(200);
      const logs = info.mock.calls.flat().join(" ");
      expect(logs).toContain("arcjet.chat.dry_run");
      expect(logs).toContain("PROMPT_INJECTION");
      expect(logs).not.toContain("private research question");
    } finally {
      info.mockRestore();
    }
  });

  it("falls back to another model and lets the user retry a failed turn", async () => {
    const s = await setup();
    s.setModels(
      mockModel([{ error: true }]),
      mockModel([{ text: "Fallback answer." }]),
    );
    const first = await s.send(message("What closes soon?"));
    expect(first.status).toBe(200);
    const threadId = first.threadId as string;
    expect(first.text).toContain("Fallback answer.");

    s.setModels(mockModel([{ error: true }]));
    const failed = await s.send(message("And next week?", threadId));
    expect(failed.status).toBe(503);
    expect(JSON.parse(failed.text).code).toBe("MODEL_UNAVAILABLE");

    s.setModels(mockModel([{ text: "Recovered answer." }]));
    const retried = await s.send({ action: "retry", threadId });
    expect(retried.status).toBe(200);
    const saved = await s.load(threadId);
    expect(saved.map((m) => m.role)).toEqual([
      "user",
      "assistant",
      "user",
      "assistant",
    ]);
  });

  it("returns upcoming deadlines and queues web research", async () => {
    const s = await setup();
    s.setModels(
      mockModel([
        {
          tools: [
            { name: "listUpcomingDeadlines", input: { days: 14 } },
            { name: "getOpportunity", input: { idOrSlug: "tech-fellowship" } },
            {
              name: "webResearch",
              input: { query: "climate grants Cameroon" },
            },
          ],
        },
        { text: "One opportunity closes soon. [S1]" },
      ]),
    );
    const response = await s.send(message("What closes in the next 14 days?"));
    const saved = await s.load(response.threadId as string);
    expect(collectCitations(saved)).toHaveLength(1);
    expect(s.web).toHaveBeenCalledTimes(1);
    const searches = await s.t.run((ctx) =>
      ctx.db.query("copilotWebSearches").collect(),
    );
    expect(searches).toHaveLength(1);
  });
});
