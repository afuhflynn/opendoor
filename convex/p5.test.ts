import rateLimiterTest from "@convex-dev/rate-limiter/test";
import type { FunctionArgs } from "convex/server";
import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import * as applications from "./applications";
import * as eligibility from "./eligibility";
import * as opportunities from "./opportunities";
import * as profiles from "./profiles";
import * as research from "./research";
import * as saved from "./saved";
import schema from "./schema";

const modules = {
  "./_generated/api.ts": async () => ({}),
  "./applications.ts": async () => applications,
  "./eligibility.ts": async () => eligibility,
  "./opportunities.ts": async () => opportunities,
  "./profiles.ts": async () => profiles,
  "./research.ts": async () => research,
  "./saved.ts": async () => saved,
};

function setup() {
  const t = convexTest(schema, modules);
  rateLimiterTest.register(t, "rateLimiter");
  return t;
}

type OpportunityInput = FunctionArgs<typeof internal.opportunities.create>;

const DAY = 24 * 60 * 60 * 1000;

function opportunity(
  slug: string,
  overrides: Partial<OpportunityInput> = {},
): OpportunityInput {
  return {
    slug,
    title: `Opportunity ${slug}`,
    organization: "Example Foundation",
    category: "fellowship",
    summary: "A fully funded fellowship for African technologists.",
    description:
      "A detailed description of the fellowship with enough characters to satisfy publication validation in tests.",
    locationScope: "africa",
    countries: ["Cameroon", "Kenya"],
    workModes: ["remote"],
    fundingType: "fully_funded",
    fundingDetails: "Tuition, stipend and travel covered.",
    benefits: ["Stipend", "Mentorship"],
    requiredDocuments: ["CV"],
    educationLevels: ["undergraduate", "postgraduate"],
    fieldsOfStudy: ["Computer Science"],
    nationalityRules: { scope: "list", countries: ["Cameroon", "Kenya"] },
    deadlineType: "fixed",
    deadlineAt: Date.now() + 10 * DAY,
    applicationUrl: `https://example.org/${slug}`,
    instructions: "Apply through the official portal.",
    status: "published",
    verificationStatus: "verified",
    isDemo: false,
    ...overrides,
  };
}

async function createOpportunity(
  t: ReturnType<typeof setup>,
  slug: string,
  overrides: Partial<OpportunityInput> = {},
): Promise<Id<"opportunities">> {
  return await t.mutation(internal.opportunities.create, {
    ...opportunity(slug, overrides),
    slug,
  });
}

async function createSource(
  t: ReturnType<typeof setup>,
  opportunityId: Id<"opportunities">,
  url: string,
  capturedAt: number,
) {
  return await t.run(async (ctx) => {
    return await ctx.db.insert("opportunitySources", {
      opportunityId,
      url,
      canonicalUrl: url,
      sourceType: "official",
      publisherDomain: new URL(url).host,
      title: `Source ${url}`,
      contentHash: url,
      evidence: [
        {
          field: "deadline",
          value: "2027-02-01",
          quote: "Applications close on February 1, 2027.",
          sourceUrl: url,
        },
      ],
      capturedAt,
      checkIntervalHours: 24,
      verificationStatus: "verified",
    });
  });
}

async function attachPrimarySource(
  t: ReturnType<typeof setup>,
  opportunityId: Id<"opportunities">,
  sourceId: Id<"opportunitySources">,
) {
  await t.run(async (ctx) => {
    await ctx.db.patch(opportunityId, { sourceId });
  });
}

const profileInput = {
  displayName: "Ada Nfor",
  headline: "Computer Science student",
  countryOfResidence: "Cameroon",
  nationality: "Cameroonian",
  dateOfBirth: "2003-05-14",
  educationLevel: "undergraduate" as const,
  fieldOfStudy: "Computer Science",
  graduationYear: 2027,
  institution: "University of Buea",
  skills: ["TypeScript", "React"],
  interests: ["AI", "Climate"],
  experienceYears: 2,
  careerGoals: "Find funded fellowships.",
  entrepreneurshipInterests: ["Climate tech"],
  preferredCategories: ["Fellowship"],
  preferredFunding: ["Fully funded"],
  preferredLocations: ["Cameroon", "Africa"],
  preferredWorkModes: ["Remote"],
};

describe("P5 research threads & messages", () => {
  it("creates, lists, renames and deletes threads with ownership checks", async () => {
    const t = setup();
    const ada = t.withIdentity({ subject: "user-ada" });
    const other = t.withIdentity({ subject: "user-other" });

    const defaultThreadId = await ada.mutation(api.research.createThread, {});
    const titledThreadId = await ada.mutation(api.research.createThread, {
      title: "  Fellowships in climate   ",
    });

    const listed = await ada.query(api.research.listThreads, {});
    expect(listed).toHaveLength(2);
    expect(
      listed.find(
        (thread: { _id: unknown; title?: string }) =>
          thread._id === defaultThreadId,
      )?.title,
    ).toBe("New research");
    expect(
      listed.find(
        (thread: { _id: unknown; title?: string }) =>
          thread._id === titledThreadId,
      )?.title,
    ).toBe("Fellowships in climate");

    expect(await other.query(api.research.listThreads, {})).toEqual([]);
    expect(
      await other.query(api.research.getThread, {
        threadId: defaultThreadId,
      }),
    ).toBeNull();
    await expect(
      other.mutation(api.research.renameThread, {
        threadId: defaultThreadId,
        title: "Hijacked",
      }),
    ).rejects.toThrow(/not found/i);
    await expect(
      other.mutation(api.research.deleteThread, {
        threadId: defaultThreadId,
      }),
    ).rejects.toThrow(/not found/i);

    await ada.mutation(api.research.renameThread, {
      threadId: defaultThreadId,
      title: "  Renamed thread  ",
    });
    const renamed = await ada.query(api.research.getThread, {
      threadId: defaultThreadId,
    });
    expect(renamed?.thread.title).toBe("Renamed thread");

    await ada.mutation(api.research.deleteThread, {
      threadId: titledThreadId,
    });
    expect(await ada.query(api.research.listThreads, {})).toHaveLength(1);
  });

  it("persists the user turn idempotently and derives a deterministic title", async () => {
    const t = setup();
    const ada = t.withIdentity({ subject: "user-ada" });
    const other = t.withIdentity({ subject: "user-other" });
    const threadId = await ada.mutation(api.research.createThread, {});

    const message = {
      clientId: "msg-1",
      role: "user" as const,
      parts: [
        {
          type: "text",
          text: "Fully funded **tech** fellowships for Cameroonians",
        },
      ],
    };

    const first = await ada.mutation(api.research.persistUserTurn, {
      threadId,
      message,
    });
    const second = await ada.mutation(api.research.persistUserTurn, {
      threadId,
      message,
    });
    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.messageId).toBe(first.messageId);

    const loaded = await ada.query(api.research.getThread, { threadId });
    expect(loaded?.messages).toHaveLength(1);
    expect(loaded?.messages[0].clientId).toBe("msg-1");
    expect(loaded?.thread.title).toBe(
      "Fully funded tech fellowships for Cameroonians",
    );
    expect(loaded?.thread.title.length).toBeLessThanOrEqual(60);
    expect(loaded?.thread.lastMessagePreview).toContain(
      "Fully funded **tech** fellowships",
    );

    await expect(
      ada.mutation(api.research.persistUserTurn, {
        threadId,
        message: { ...message, clientId: "msg-2", role: "assistant" },
      }),
    ).rejects.toThrow(/Only user messages/i);

    await expect(
      other.mutation(api.research.persistUserTurn, {
        threadId,
        message: { ...message, clientId: "msg-3" },
      }),
    ).rejects.toThrow(/not found/i);
  });

  it("upserts the transcript in place, including approval continuations", async () => {
    const t = setup();
    const ada = t.withIdentity({ subject: "user-ada" });
    const other = t.withIdentity({ subject: "user-other" });
    const threadId = await ada.mutation(api.research.createThread, {});

    const userMessage = {
      clientId: "u1",
      role: "user" as const,
      parts: [{ type: "text", text: "Save the climate fellowship" }],
    };
    const assistantApprovalRequested = {
      clientId: "a1",
      role: "assistant" as const,
      parts: [
        {
          type: "tool-saveOpportunity",
          toolCallId: "call-1",
          toolName: "saveOpportunity",
          state: "approval-requested",
          inputJson: JSON.stringify({ slug: "climate-fellowship" }),
          approvalJson: JSON.stringify({
            id: "approval-1",
            approved: undefined,
          }),
        },
      ],
    };

    await ada.mutation(api.research.syncThreadMessages, {
      threadId,
      messages: [userMessage, assistantApprovalRequested],
    });
    const afterFirst = await ada.mutation(api.research.syncThreadMessages, {
      threadId,
      messages: [userMessage, assistantApprovalRequested],
    });
    expect(afterFirst.inserted).toBe(0);
    expect(afterFirst.updated).toBe(0);

    const assistantApproved = {
      ...assistantApprovalRequested,
      parts: [
        {
          ...assistantApprovalRequested.parts[0],
          state: "approval-responded",
          approvalJson: JSON.stringify({
            id: "approval-1",
            approved: true,
          }),
        },
      ],
    };
    const updated = await ada.mutation(api.research.syncThreadMessages, {
      threadId,
      messages: [userMessage, assistantApproved],
    });
    expect(updated.inserted).toBe(0);
    expect(updated.updated).toBe(1);
    expect(updated.title).toBe("Save the climate fellowship");

    const loaded = await ada.query(api.research.getThread, { threadId });
    expect(loaded?.messages).toHaveLength(2);
    expect(loaded?.messages[1].parts[0].state).toBe("approval-responded");
    expect(loaded?.messages[1].parts[0].approvalJson).toContain(
      '"approved":true',
    );
    expect(loaded?.thread.title).toBe("Save the climate fellowship");

    const appended = await ada.mutation(api.research.syncThreadMessages, {
      threadId,
      messages: [
        userMessage,
        assistantApproved,
        {
          clientId: "a2",
          role: "assistant",
          parts: [
            {
              type: "tool-saveOpportunity",
              toolCallId: "call-1",
              toolName: "saveOpportunity",
              state: "output-available",
              inputJson: JSON.stringify({ slug: "climate-fellowship" }),
              outputJson: JSON.stringify({ saved: true }),
            },
            { type: "text", text: "Saved [1]" },
          ],
        },
      ],
    });
    expect(appended.inserted).toBe(1);
    expect(appended.updated).toBe(0);
    const final = await ada.query(api.research.getThread, { threadId });
    expect(final?.messages).toHaveLength(3);
    expect(final?.thread.lastMessagePreview).toBe("Saved [1]");

    await expect(
      other.mutation(api.research.syncThreadMessages, {
        threadId,
        messages: [userMessage],
      }),
    ).rejects.toThrow(/not found/i);
  });

  it("records AI runs for the current user", async () => {
    const t = setup();
    const ada = t.withIdentity({ subject: "user-ada" });
    await ada.mutation(api.research.recordAiRun, {
      task: "chat",
      model: "openrouter/free-model",
      provider: "openrouter",
      promptTokens: 120,
      completionTokens: 45,
      latencyMs: 900,
      outcome: "ok",
    });
    const rows = await t.run(
      async (ctx) => await ctx.db.query("aiRuns").collect(),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].userId).toBe("user-ada");
    expect(rows[0].outcome).toBe("ok");
    expect(rows[0].promptTokens).toBe(120);
  });

  it("enforces the researchWrite rate limit and per-user quota", async () => {
    const t = setup();
    const ada = t.withIdentity({ subject: "user-ada" });
    const threadId = await ada.mutation(api.research.createThread, {});
    await ada.mutation(api.research.consumeMyQuota, {
      period: "day",
      cost: 2,
    });
    const quota = await ada.query(api.research.getQuota, {
      key: "user-ada",
      period: "day",
    });
    expect(quota.count).toBe(2);

    for (let i = 0; i < 60; i += 1) {
      await ada.mutation(api.research.persistUserTurn, {
        threadId,
        message: {
          clientId: `burst-${i}`,
          role: "user",
          parts: [{ type: "text", text: `Message ${i}` }],
        },
      });
    }
    await expect(
      ada.mutation(api.research.persistUserTurn, {
        threadId,
        message: {
          clientId: "burst-overflow",
          role: "user",
          parts: [{ type: "text", text: "Overflow" }],
        },
      }),
    ).rejects.toThrow(/rate/i);
  });
});

describe("P5 copilot context & catalogue reads", () => {
  it("returns compact chat context scoped to the user", async () => {
    const t = setup();
    const ada = t.withIdentity({ subject: "user-ada" });
    const other = t.withIdentity({ subject: "user-other" });

    await ada.mutation(api.profiles.upsert, profileInput);
    const opportunityIds: Id<"opportunities">[] = [];
    for (let i = 0; i < 7; i += 1) {
      opportunityIds.push(await createOpportunity(t, `context-${i}`));
    }

    await t.run(async (ctx) => {
      for (let i = 0; i < 7; i += 1) {
        await ctx.db.insert("eligibilityAssessments", {
          userId: "user-ada",
          opportunityId: opportunityIds[i],
          status: i === 0 ? "eligible" : "potentially_eligible",
          checks: [
            {
              criterion: "education",
              requirement: "Undergraduate",
              result: "pass",
              userValue: "undergraduate",
              evidenceQuote: "Open to undergraduates.",
            },
          ],
          missingInfo: i === 0 ? ["English test score"] : [],
          relevanceScore: 100 - i,
          relevanceReasons: ["Matches field of study"],
          engineVersion: "test",
          assessedAt: Date.now(),
        });
      }
      await ctx.db.insert("savedOpportunities", {
        userId: "user-ada",
        opportunityId: opportunityIds[0],
        savedAt: Date.now(),
        watchEnabled: true,
        watchCadence: "weekly",
      });
      await ctx.db.insert("applications", {
        userId: "user-ada",
        opportunityId: opportunityIds[1],
        stage: "preparing",
        notes: "",
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    });

    const context = await ada.query(api.research.getChatContext, {});
    expect(context?.profile?.displayName).toBe("Ada Nfor");
    expect(context?.profile?.skills).toEqual(["TypeScript", "React"]);
    expect(context?.assessments).toHaveLength(5);
    expect(context?.assessments[0].status).toBe("eligible");
    expect(context?.assessments[0].missingInfo).toEqual(["English test score"]);
    expect(context?.saved).toHaveLength(1);
    expect(context?.applications).toHaveLength(1);
    expect(context?.applications[0].stage).toBe("preparing");
    expect(JSON.stringify(context)).not.toContain("extras");

    expect(await other.query(api.research.getChatContext, {})).toEqual({
      profile: null,
      assessments: [],
      saved: [],
      applications: [],
      generatedAt: expect.any(Number),
    });
  });

  it("scopes stored sources to published opportunities and orders primary first", async () => {
    const t = setup();
    const ada = t.withIdentity({ subject: "user-ada" });
    const publishedId = await createOpportunity(t, "published-opp");
    const draftId = await createOpportunity(t, "draft-opp", {
      status: "needs_review",
    });
    const older = await createSource(
      t,
      publishedId,
      "https://official.example.org/older",
      100,
    );
    const primary = await createSource(
      t,
      publishedId,
      "https://official.example.org/primary",
      200,
    );
    await createSource(
      t,
      publishedId,
      "https://official.example.org/newest",
      300,
    );
    await createSource(t, draftId, "https://draft.example.org/source", 400);
    await attachPrimarySource(t, publishedId, primary);

    const result = await ada.query(api.research.getStoredSources, {
      slugs: ["published-opp", "draft-opp", "missing-opp"],
    });
    expect(result).toHaveLength(1);
    expect(result[0].slug).toBe("published-opp");
    expect(result[0].sources[0].id).toBe(primary);
    expect(result[0].sources[0].url).toContain("primary");
    expect(result[0].sources[0].evidence[0].quote).toContain(
      "February 1, 2027",
    );
    expect(
      result[0].sources.map((source: { id: string }) => source.id),
    ).toContain(older);
  });

  it("lists upcoming fixed-deadline opportunities within the window sorted ascending", async () => {
    const t = setup();
    const ada = t.withIdentity({ subject: "user-ada" });
    const now = Date.now();
    await createOpportunity(t, "soon-b", { deadlineAt: now + 5 * DAY });
    await createOpportunity(t, "sooner-a", { deadlineAt: now + 2 * DAY });
    await createOpportunity(t, "later-c", { deadlineAt: now + 30 * DAY });
    await createOpportunity(t, "rolling-d", {
      deadlineType: "rolling",
      deadlineAt: undefined,
    });
    await createOpportunity(t, "draft-e", {
      deadlineAt: now + 3 * DAY,
      status: "needs_review",
    });

    const upcoming = await ada.query(api.research.listUpcomingDeadlines, {
      days: 14,
      limit: 10,
    });
    expect(upcoming.map((item: { slug: string }) => item.slug)).toEqual([
      "sooner-a",
      "soon-b",
    ]);
    expect(upcoming[0].deadlineAt).toBeLessThan(upcoming[1].deadlineAt);
  });
});

describe("P5 saved.save idempotency", () => {
  it("saves once and never unsaves on repeated calls", async () => {
    const t = setup();
    const ada = t.withIdentity({ subject: "user-ada" });
    const opportunityId = await createOpportunity(t, "save-opp");

    const first = await ada.mutation(api.saved.save, { opportunityId });
    const second = await ada.mutation(api.saved.save, {
      opportunityId,
      watch: true,
      watchCadence: "daily",
      note: "Check transcript",
    });
    expect(first).toEqual({ saved: true, watchEnabled: false });
    expect(second).toEqual({ saved: true, watchEnabled: true });

    const savedRow = await ada.query(api.saved.getMineForOpportunity, {
      opportunityId,
    });
    expect(savedRow?.watchEnabled).toBe(true);
    expect(savedRow?.watchCadence).toBe("daily");
    expect(savedRow?.note).toBe("Check transcript");
    const all = await ada.query(api.saved.listMine, {});
    expect(all).toHaveLength(1);
  });
});
