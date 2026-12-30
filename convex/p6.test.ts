import { register as registerBetterAuth } from "@convex-dev/better-auth/test";
import rateLimiterTest from "@convex-dev/rate-limiter/test";
import type { FunctionArgs } from "convex/server";
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  deleteUserMemory,
  retrieveMemoryContext,
  syncProfileMemory,
} from "../lib/memory/supermemory";
import { sha256, telegramChannel } from "../lib/notifications/photon";
import { api, components, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import * as accountModule from "./account";
import * as applicationsModule from "./applications";
import * as authModule from "./auth";
import * as deliveryModule from "./delivery";
import * as httpModule from "./http";
import * as ingestionModule from "./ingestion";
import * as memoryModule from "./memory";
import * as notificationSettingsModule from "./notificationSettings";
import * as notificationsModule from "./notifications";
import * as opportunitiesModule from "./opportunities";
import * as p6HttpModule from "./p6Http";
import * as profilesModule from "./profiles";
import * as researchModule from "./research";
import * as reviewModule from "./review";
import * as savedModule from "./saved";
import schema from "./schema";
import * as watchModule from "./watch";

type Event = { id?: string; name?: string; data: Record<string, unknown> };
type Handler = (ctx: {
  event: Event;
  step: Record<string, unknown>;
}) => Promise<unknown>;

const mocks = vi.hoisted(() => ({
  call: null as
    | null
    | ((op: string, data: Record<string, unknown>) => Promise<unknown>),
  markdown: "",
}));

vi.mock("../inngest/client", () => ({
  inngest: {
    createFunction: (_config: unknown, a: unknown, b?: unknown) =>
      typeof b === "function" ? b : a,
    send: async () => undefined,
  },
}));
vi.mock("../inngest/p6-client", async (original) => ({
  ...(await original<typeof import("../inngest/p6-client")>()),
  p6Call: (op: string, data: Record<string, unknown> = {}) => {
    if (!mocks.call) throw new Error("Test service not initialized");
    return mocks.call(op, data);
  },
}));
vi.mock("../lib/research/serviceClient", () => ({
  serviceCall: async () => ({ ok: true }),
}));
vi.mock("../lib/research/firecrawl", async (original) => ({
  ...(await original<typeof import("../lib/research/firecrawl")>()),
  scrapeUrl: async (url: string) => ({
    url,
    markdown: mocks.markdown,
    contentHash: await sha256(mocks.markdown),
  }),
}));

import { dispatchNotification } from "../inngest/functions/dispatch-notification";
import { onboardingFollowup } from "../inngest/functions/onboarding-followup";
import { watchRefreshSource } from "../inngest/functions/watch-refresh";

const modules = {
  "./_generated/api.ts": async () => ({}),
  "./account.ts": async () => accountModule,
  "./applications.ts": async () => applicationsModule,
  "./auth.ts": async () => authModule,
  "./delivery.ts": async () => deliveryModule,
  "./http.ts": async () => httpModule,
  "./ingestion.ts": async () => ingestionModule,
  "./memory.ts": async () => memoryModule,
  "./notifications.ts": async () => notificationsModule,
  "./notificationSettings.ts": async () => notificationSettingsModule,
  "./opportunities.ts": async () => opportunitiesModule,
  "./p6Http.ts": async () => p6HttpModule,
  "./profiles.ts": async () => profilesModule,
  "./research.ts": async () => researchModule,
  "./review.ts": async () => reviewModule,
  "./saved.ts": async () => savedModule,
  "./watch.ts": async () => watchModule,
};
const DAY = 86_400_000;
const START = Date.parse("2027-01-10T12:00:00Z");

const sourceUrl = "https://example.org/fellowships/2027";

type PublishOpportunity = FunctionArgs<
  typeof internal.ingestion.publish
>["opportunity"];

function opportunityPayload(
  overrides: Partial<PublishOpportunity> = {},
): PublishOpportunity {
  return {
    slug: "ingested-fellowship",
    title: "Ingested Fellowship 2027",
    organization: "Example Foundation",
    category: "fellowship",
    summary:
      "A fully funded fellowship extracted from a submitted public URL for testing.",
    description:
      "This is a sufficiently long description of the fellowship opportunity used to validate the ingestion publish path end to end.",
    locationScope: "africa",
    countries: ["Cameroon"],
    workModes: ["onsite"],
    fundingType: "fully_funded",
    fundingDetails: "Full tuition, stipend, and travel.",
    benefits: ["Tuition", "Stipend"],
    requiredDocuments: ["CV", "Transcript"],
    educationLevels: ["postgraduate"],
    fieldsOfStudy: ["Climate Science"],
    nationalityRules: { scope: "list", countries: ["Cameroon"] },
    deadlineType: "fixed",
    deadlineAt: Date.now() + 21 * 24 * 60 * 60 * 1000,
    applicationUrl: "https://apply.example.org/fellowship",
    instructions: "Apply via the portal.",
    status: "published",
    verificationStatus: "verified",
    isDemo: false,
    ...overrides,
  };
}

const sourcePayload = {
  url: sourceUrl,
  canonicalUrl: "https://example.org/fellowships/2027",
  publisherDomain: "example.org",
  title: "Ingested Fellowship 2027",
  contentHash: "abc123hash",
  extractedMarkdown: "# Fellowship page markdown",
  evidence: [
    {
      field: "deadline",
      value: "2027-01-15",
      quote: "Applications close January 15, 2027.",
      sourceUrl,
    },
  ],
};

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
  skills: ["React", "TypeScript", "Python"],
  interests: ["Climate", "AI"],
  experienceYears: 2,
  careerGoals: "Find funded fellowships in climate technology.",
  entrepreneurshipInterests: [],
  preferredCategories: ["Fellowship"],
  preferredFunding: ["Fully funded"],
  preferredLocations: ["Cameroon"],
  preferredWorkModes: ["Remote"],
};

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(START);
  for (const key of [
    "SUPERMEMORY_API_KEY",
    "PHOTON_API_KEY",
    "PHOTON_PROJECT_ID",
    "PHOTON_WEBHOOK_SECRET",
    "RESEND_API_KEY",
    "OPENROUTER_API_KEY",
    "ARCJET_KEY",
    "REVIEWER_EMAILS",
  ]) {
    vi.stubEnv(key, "");
  }
  vi.stubEnv("FIRECRAWL_API_KEY", "test-firecrawl");
  vi.stubEnv("SERVICE_SECRET", "test-service-secret");
  fetchMock = vi.fn(async () => {
    throw new Error("Unexpected network request");
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const iso = (time: number) => new Date(time).toISOString().slice(0, 10);

async function setup() {
  const t = convexTest(schema, modules);
  rateLimiterTest.register(t, "rateLimiter");
  registerBetterAuth(t);
  const alice = t.withIdentity({
    subject: "alice",
    email: "alice@example.org",
  });
  const bob = t.withIdentity({ subject: "bob", email: "bob@example.org" });
  const stranger = t.withIdentity({
    subject: "stranger",
    email: "stranger@example.org",
  });
  const deadline = Date.parse("2027-01-31T00:00:00Z");
  mocks.markdown = `# Fellowship\n\nDeadline: ${iso(deadline)}`;
  const initial = mocks.markdown;
  const jobId = await alice.mutation(api.ingestion.createJob, {
    sourceUrl,
    kind: "url",
  });
  const opportunityId = await t.mutation(internal.ingestion.publish, {
    jobId,
    decision: "published",
    reasons: [],
    opportunity: opportunityPayload({
      deadlineAt: deadline,
      educationLevels: ["undergraduate"],
      fieldsOfStudy: ["Computer Science"],
    }),
    source: {
      ...sourcePayload,
      contentHash: await sha256(initial),
      extractedMarkdown: initial,
    },
  });
  const sourceId = await t.run(async (ctx) => {
    const opportunity = await ctx.db.get(opportunityId);
    if (!opportunity?.sourceId) throw new Error("Missing source");
    return opportunity.sourceId;
  });

  mocks.call = async (operation, data) => {
    const response = await t.fetch("/service/p6", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-service-secret": "test-service-secret",
      },
      body: JSON.stringify({ operation, data }),
    });
    const json = (await response.json()) as { data?: unknown };
    if (!response.ok) {
      throw new Error(`Service call failed: ${operation} ${response.status}`);
    }
    return json.data;
  };

  const events: Event[] = [];
  const step = {
    run: async (_id: string, fn: () => Promise<unknown>) => await fn(),
    sendEvent: async (_id: string, event: Event | Event[]) => {
      events.push(...(Array.isArray(event) ? event : [event]));
    },
    sleepUntil: async (_id: string, until: Date) => {
      vi.setSystemTime(until);
    },
  };
  async function run(fn: unknown, data: Record<string, unknown>) {
    return await (fn as Handler)({ event: { id: "event-1", data }, step });
  }
  async function flush() {
    while (events.length) {
      const event = events.shift();
      if (event) await run(dispatchNotification, event.data);
    }
  }
  async function save(userId = "alice") {
    await t.run(async (ctx) => {
      await ctx.db.insert("savedOpportunities", {
        userId,
        opportunityId,
        savedAt: Date.now(),
        watchEnabled: true,
        watchCadence: "daily",
      });
    });
  }
  const snapshots = () =>
    t.run(async (ctx) => await ctx.db.query("opportunitySnapshots").collect());
  const deliveries = () =>
    t.run(
      async (ctx) => await ctx.db.query("notificationDeliveries").collect(),
    );
  return {
    t,
    alice,
    bob,
    stranger,
    opportunityId,
    sourceId,
    deadline,
    run,
    flush,
    save,
    snapshots,
    deliveries,
    events,
  };
}

const preferences = {
  emailEnabled: true,
  inAppEnabled: true,
  telegramEnabled: false,
  deadlineLeadDays: [7, 3, 1],
  quietHoursStart: "",
  quietHoursEnd: "",
  timezone: "UTC",
};

describe("P6 opportunity watch", () => {
  it("turns a simulated deadline change into a snapshot and notifications only for interested users", async () => {
    const s = await setup();
    await s.save("alice");
    await s.t.run(async (ctx) => {
      for (const [userId, stage] of [
        ["bob", "preparing"],
        ["closed-user", "rejected"],
      ] as const) {
        await ctx.db.insert("applications", {
          userId,
          opportunityId: s.opportunityId,
          stage,
          notes: "",
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
      }
    });
    const before = (await s.snapshots()).length;
    const next = s.deadline + 5 * DAY;
    mocks.markdown = `# Fellowship\n\nDeadline: ${iso(next)}`;

    expect(await s.run(watchRefreshSource, { sourceId: s.sourceId })).toEqual({
      status: "meaningful",
    });
    await s.flush();

    const snapshots = await s.snapshots();
    expect(snapshots).toHaveLength(before + 1);
    const latest = snapshots[snapshots.length - 1];
    expect(latest.changedFields).toContainEqual(
      expect.objectContaining({
        field: "deadlineAt",
        previous: iso(s.deadline),
        current: iso(next),
      }),
    );
    const opportunity = await s.t.run((ctx) => ctx.db.get(s.opportunityId));
    expect(opportunity?.deadlineAt).toBe(next);

    const notifications = await s.t.run((ctx) =>
      ctx.db.query("notifications").collect(),
    );
    expect(notifications.map((n) => n.userId).sort()).toEqual(["alice", "bob"]);
    expect(notifications.every((n) => n.type === "source_changed")).toBe(true);

    const inbox = await s.alice.query(api.notificationSettings.inbox, {});
    expect(inbox.unread).toBe(1);
    await expect(
      s.stranger.mutation(api.notificationSettings.setRead, {
        notificationId: inbox.items[0]._id,
        read: true,
      }),
    ).rejects.toThrow();
    await s.alice.mutation(api.notificationSettings.setRead, {
      notificationId: inbox.items[0]._id,
      read: true,
    });
    expect(
      (await s.alice.query(api.notificationSettings.inbox, {})).unread,
    ).toBe(0);
    await s.alice.mutation(api.notificationSettings.setRead, {
      notificationId: inbox.items[0]._id,
      read: false,
    });
    await s.alice.mutation(api.notificationSettings.markAllRead, {});
    expect(
      (await s.alice.query(api.notificationSettings.inbox, {})).unread,
    ).toBe(0);

    expect(await s.run(watchRefreshSource, { sourceId: s.sourceId })).toEqual({
      status: "unchanged",
    });
    expect(await s.snapshots()).toHaveLength(before + 1);
    expect(
      (await s.alice.query(api.watch.overview, {})).timeline[0].sourceUrl,
    ).toBe(sourceUrl);
    expect((await s.stranger.query(api.watch.overview, {})).items).toEqual([]);
    await expect(
      s.stranger.mutation(api.watch.requestCheck, {
        opportunityId: s.opportunityId,
      }),
    ).rejects.toThrow();
  });

  it("holds ambiguous changes for review and records minor changes silently", async () => {
    const s = await setup();
    await s.save();
    const source = await s.t.run((ctx) => ctx.db.get(s.sourceId));
    expect(source).not.toBeNull();
    mocks.markdown += "\n\nVisit our community page.";
    await s.run(watchRefreshSource, { sourceId: s.sourceId });
    expect(await s.deliveries()).toHaveLength(0);

    mocks.markdown = "# Fellowship\n\nDeadline: to be announced soon";
    expect(await s.run(watchRefreshSource, { sourceId: s.sourceId })).toEqual({
      status: "needs_review",
    });
    expect(await s.deliveries()).toHaveLength(0);
    const pending = (await s.snapshots()).find(
      (x) => x.reviewStatus === "pending",
    );
    expect(pending).toBeDefined();
    vi.stubEnv("REVIEWER_EMAILS", "alice@example.org");
    await s.save("bob");
    await expect(
      s.bob.mutation(api.watch.reviewChange, {
        snapshotId: pending?._id as Id<"opportunitySnapshots">,
        decision: "approved",
      }),
    ).rejects.toThrow();
    await s.alice.mutation(api.watch.reviewChange, {
      snapshotId: pending?._id as Id<"opportunitySnapshots">,
      decision: "rejected",
    });
    expect((await s.t.run((ctx) => ctx.db.get(s.opportunityId)))?.status).toBe(
      "published",
    );
  });
});

describe("P6 reminders, preferences and match drops", () => {
  it("deduplicates deadline reminders and respects local time and preferences", async () => {
    const s = await setup();
    await s.save();
    await expect(
      s.alice.mutation(api.notificationSettings.save, {
        ...preferences,
        timezone: "Not/AZone",
      }),
    ).rejects.toThrow();
    await expect(
      s.alice.mutation(api.notificationSettings.save, {
        ...preferences,
        telegramEnabled: true,
      }),
    ).rejects.toThrow();
    await s.alice.mutation(api.notificationSettings.save, {
      ...preferences,
      deadlineLeadDays: [3],
      timezone: "Africa/Douala",
    });

    const scan = () =>
      s.t.mutation(internal.delivery.scanDeadlines, {
        paginationOpts: { numItems: 50, cursor: null },
      });
    vi.setSystemTime(Date.parse("2027-01-28T06:30:00Z")); // 07:30 in Douala
    expect((await scan()).deliveryIds).toHaveLength(0);
    vi.setSystemTime(Date.parse("2027-01-28T07:30:00Z")); // 08:30 in Douala
    const first = await scan();
    expect(first.deliveryIds).toHaveLength(1);
    expect((await scan()).deliveryIds).toHaveLength(0);
    await s.run(dispatchNotification, { deliveryId: first.deliveryIds[0] });
    await s.run(dispatchNotification, { deliveryId: first.deliveryIds[0] });
    const inbox = await s.alice.query(api.notificationSettings.inbox, {});
    expect(inbox.items).toHaveLength(1);
    expect(inbox.items[0].type).toBe("deadline_soon");
  });

  it("defers external messages during quiet hours and honors disabled channels", async () => {
    const s = await setup();
    const authUser = await s.t.run((ctx) =>
      ctx.runMutation(components.betterAuth.adapter.create, {
        input: {
          model: "user",
          data: {
            name: "Quiet User",
            email: "quiet@example.org",
            emailVerified: true,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
        },
      }),
    );
    const userId = String(authUser._id);
    const quiet = s.t.withIdentity({ subject: userId });
    await quiet.mutation(api.notificationSettings.save, {
      ...preferences,
      inAppEnabled: false,
      quietHoursStart: "22:00",
      quietHoursEnd: "08:00",
    });
    vi.stubEnv("RESEND_API_KEY", "test-resend");
    fetchMock.mockImplementation(async () => Response.json({ id: "email-1" }));
    vi.setSystemTime(Date.parse("2027-01-10T23:00:00Z"));
    const queued = await s.t.mutation(internal.delivery.enqueue, {
      userId,
      key: "quiet",
      type: "system",
      title: "Update",
      body: "A useful update",
    });
    await s.run(dispatchNotification, { deliveryId: queued.deliveryId });
    expect(Date.now()).toBe(Date.parse("2027-01-11T08:00:00Z"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      "https://api.resend.com/emails",
    );
    expect(
      (await quiet.query(api.notificationSettings.inbox, {})).items,
    ).toHaveLength(0);
  });

  it("keeps onboarding, the 24-hour match drop and watch working without Supermemory or Photon", async () => {
    const s = await setup();
    await s.save();
    const onboarded = await s.alice.mutation(
      api.profiles.completeOnboarding,
      profileInput,
    );
    expect(onboarded.firstMatchDropAt).toBeGreaterThanOrEqual(START + DAY);
    expect(onboarded.firstMatchDropAt).toBeLessThan(START + DAY + 1000);
    await s.alice.mutation(api.profiles.upsert, {
      ...profileInput,
      headline: "Updated headline",
    });
    expect(
      await s.alice.mutation(api.notificationSettings.startTelegramLink, {}),
    ).toEqual({ available: false });
    expect(
      (await s.alice.query(api.notificationSettings.get, {}))
        ?.telegramAvailable,
    ).toBe(false);
    expect(
      await s.t.mutation(internal.delivery.createMatchDrop, {
        userId: "alice",
      }),
    ).toMatchObject({ state: "early" });

    await s.t.run(async (ctx) => {
      await ctx.db.insert("notificationChannels", {
        userId: "alice",
        channel: "telegram",
        spaceId: "space-1",
        senderId: "sender-1",
        linkedAt: Date.now(),
      });
      await ctx.db.insert("notificationPreferences", {
        userId: "alice",
        emailEnabled: true,
        inAppEnabled: true,
        telegramEnabled: true,
        whatsappEnabled: false,
        deadlineLeadDays: [7, 3, 1],
        timezone: "UTC",
      });
    });

    await s.run(onboardingFollowup, { userId: "alice" });
    await s.flush();
    expect(Date.now()).toBe(onboarded.firstMatchDropAt);
    const inbox = await s.alice.query(api.notificationSettings.inbox, {});
    expect(inbox.items).toHaveLength(1);
    expect(inbox.items[0]).toMatchObject({
      type: "match_drop_ready",
      href: "/dashboard#match-drop",
    });
    expect(
      (await s.alice.query(api.notificationSettings.matchDrop, {}))?.matches,
    ).toHaveLength(1);
    expect((await s.deliveries())[0]).toMatchObject({
      status: "completed",
      telegramStatus: "skipped",
    });
    await s.run(onboardingFollowup, { userId: "alice" });
    await s.flush();
    expect(
      (await s.alice.query(api.notificationSettings.inbox, {})).items,
    ).toHaveLength(1);

    expect(await retrieveMemoryContext("alice")).toEqual({
      status: "skipped",
      context: [],
    });
    expect(await syncProfileMemory("alice", profileInput)).toEqual({
      status: "skipped",
    });
    expect(await deleteUserMemory("alice")).toEqual({ status: "skipped" });
    expect(
      await telegramChannel.send(
        { spaceId: "space-1", senderId: "sender-1" },
        "Hello",
      ),
    ).toEqual({ status: "skipped", reason: "not_configured" });

    mocks.markdown = "# Fellowship\n\nDeadline: 2027-02-02";
    await s.run(watchRefreshSource, { sourceId: s.sourceId });
    await s.flush();
    expect(
      (await s.alice.query(api.notificationSettings.inbox, {})).items,
    ).toHaveLength(2);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

const webhookSecretBytes = new TextEncoder().encode(
  "local-test-webhook-secret",
);

async function signedWebhook(
  code: string,
  valid = true,
): Promise<{ method: "POST"; headers: Record<string, string>; body: string }> {
  const body = JSON.stringify({
    type: "message.received",
    data: {
      object: {
        platform: "telegram",
        status: "received",
        projectId: "project-test",
        space: { id: "space-1", kind: "direct" },
        sentBy: {
          kind: "human",
          handle: "alice",
          details: { username: "alice" },
        },
        receivedBy: { id: "bot-1" },
        content: { type: "text", text: `LINK-${code}` },
      },
    },
  });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const key = await crypto.subtle.importKey(
    "raw",
    webhookSecretBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`msg-1.${timestamp}.${body}`),
  );
  const encoded = btoa(String.fromCharCode(...new Uint8Array(signature)));
  return {
    method: "POST",
    body,
    headers: {
      "webhook-id": "msg-1",
      "webhook-timestamp": timestamp,
      "webhook-signature": `v1,${valid ? encoded : "AAAA"}`,
    },
  };
}

describe("P6 Telegram linking and account deletion", () => {
  it("links Telegram only through a signed webhook and consumes the code once", async () => {
    const s = await setup();
    vi.stubEnv("PHOTON_API_KEY", "test-photon");
    vi.stubEnv("PHOTON_PROJECT_ID", "project-test");
    vi.stubEnv(
      "PHOTON_WEBHOOK_SECRET",
      `whsec_${btoa("local-test-webhook-secret")}`,
    );
    fetchMock.mockImplementation(async () => Response.json({ id: "photon-1" }));
    const link = await s.alice.mutation(
      api.notificationSettings.startTelegramLink,
      { handle: "@alice" },
    );
    if (!link.available) throw new Error("Linking unavailable");

    expect(
      (
        await s.t.fetch(
          "/photon/webhook",
          await signedWebhook(link.code, false),
        )
      ).status,
    ).toBe(401);
    expect(
      (await s.alice.query(api.notificationSettings.get, {}))?.telegram,
    ).toBeNull();
    expect(
      (await s.t.fetch("/photon/webhook", await signedWebhook(link.code)))
        .status,
    ).toBe(204);
    const settings = await s.alice.query(api.notificationSettings.get, {});
    expect(settings?.telegram?.handle).toBe("alice");
    expect(settings?.preferences.telegramEnabled).toBe(true);

    await s.alice.mutation(api.notificationSettings.unlinkTelegram, {});
    await s.t.fetch("/photon/webhook", await signedWebhook(link.code));
    expect(
      (await s.alice.query(api.notificationSettings.get, {}))?.telegram,
    ).toBeNull();
    expect(
      (
        await s.t.fetch("/service/p6", {
          method: "POST",
          body: JSON.stringify({ operation: "claimPending", data: {} }),
        })
      ).status,
    ).toBe(401);
  });

  it("deletes the user's data and Better Auth account without affecting others", async () => {
    const s = await setup();
    const user = await s.t.run((ctx) =>
      ctx.runMutation(components.betterAuth.adapter.create, {
        input: {
          model: "user",
          data: {
            name: "Delete Me",
            email: "delete@example.org",
            emailVerified: true,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
        },
      }),
    );
    const userId = String(user._id);
    await s.t.run(async (ctx) => {
      await ctx.runMutation(components.betterAuth.adapter.create, {
        input: {
          model: "session",
          data: {
            userId,
            token: "session-token",
            expiresAt: Date.now() + DAY,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
        },
      });
    });
    const target = s.t.withIdentity({
      subject: userId,
      email: "delete@example.org",
    });
    await target.mutation(api.profiles.completeOnboarding, profileInput);
    await s.save(userId);
    await s.save("bob");
    await target.mutation(api.notificationSettings.save, preferences);
    await expect(
      target.action(api.account.deleteMine, { confirmation: "no" }),
    ).rejects.toThrow();

    expect(
      await target.action(api.account.deleteMine, { confirmation: "DELETE" }),
    ).toEqual({ deleted: true, pending: false });

    await s.t.run(async (ctx) => {
      expect(
        await ctx.db
          .query("profiles")
          .withIndex("by_user", (q) => q.eq("userId", userId))
          .collect(),
      ).toEqual([]);
      expect(
        await ctx.db
          .query("notificationPreferences")
          .withIndex("by_user", (q) => q.eq("userId", userId))
          .collect(),
      ).toEqual([]);
      expect(
        (await ctx.db.query("savedOpportunities").collect()).map(
          (row) => row.userId,
        ),
      ).toEqual(["bob"]);
      for (const model of ["user", "session"] as const) {
        const found = await ctx.runQuery(
          components.betterAuth.adapter.findOne,
          {
            model,
            where: [
              {
                field: model === "user" ? "_id" : "userId",
                value: userId,
              },
            ],
          },
        );
        expect(found).toBeNull();
      }
    });
    await expect(
      target.mutation(api.profiles.upsert, profileInput),
    ).rejects.toThrow();
    const late = await s.t.mutation(internal.delivery.enqueue, {
      userId,
      key: "late",
      type: "system",
      title: "Late",
      body: "Late delivery",
    });
    expect(late.deliveryId).toBeNull();
  });
});
