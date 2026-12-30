import rateLimiterTest from "@convex-dev/rate-limiter/test";
import type { FunctionArgs } from "convex/server";
import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api, internal } from "./_generated/api";
import * as applications from "./applications";
import * as eligibility from "./eligibility";
import * as ingestion from "./ingestion";
import * as notifications from "./notifications";
import * as opportunities from "./opportunities";
import * as profiles from "./profiles";
import * as research from "./research";
import * as saved from "./saved";
import schema from "./schema";
import * as seed from "./seed";

const modules = {
  "./_generated/api.ts": async () => ({}),
  "./applications.ts": async () => applications,
  "./eligibility.ts": async () => eligibility,
  "./ingestion.ts": async () => ingestion,
  "./notifications.ts": async () => notifications,
  "./opportunities.ts": async () => opportunities,
  "./profiles.ts": async () => profiles,
  "./research.ts": async () => research,
  "./saved.ts": async () => saved,
  "./seed.ts": async () => seed,
};

function setup() {
  const t = convexTest(schema, modules);
  rateLimiterTest.register(t, "rateLimiter");
  return t;
}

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

describe("P3 ingestion service functions", () => {
  it("creates a job for an authenticated user", async () => {
    const t = setup();
    const user = t.withIdentity({ subject: "user-ingest" });
    const jobId = await user.mutation(api.ingestion.createJob, {
      sourceUrl,
      kind: "url",
    });
    expect(jobId).toBeTruthy();

    const job = await user.query(api.ingestion.getMine, { jobId });
    expect(job?.status).toBe("queued");
    expect(job?.sourceUrl).toBe(sourceUrl);
  });

  it("publishes an extracted opportunity with source + snapshot and links the job", async () => {
    const t = setup();
    const user = t.withIdentity({ subject: "user-publish" });
    const jobId = await user.mutation(api.ingestion.createJob, { sourceUrl });

    const opportunityId = await t.mutation(internal.ingestion.publish, {
      jobId,
      decision: "published",
      reasons: [],
      opportunity: opportunityPayload(),
      source: sourcePayload,
    });

    expect(opportunityId).toBeTruthy();

    const job = await t.query(internal.ingestion.getJobInternal, { jobId });
    expect(job?.status).toBe("published");
    expect(job?.opportunityId).toBe(opportunityId);

    const published = await t.query(api.opportunities.list, {});
    expect(published).toHaveLength(1);
    expect(published[0].verificationStatus).toBe("verified");
    expect(published[0].sourceId).toBeTruthy();

    const duplicate = await t.query(internal.ingestion.findDuplicate, {
      canonicalUrl: sourcePayload.canonicalUrl,
      title: "Ingested Fellowship 2027",
      organization: "Example Foundation",
    });
    expect(duplicate.duplicate).toBe(true);
    expect(duplicate.reason).toBe("canonical-url");
    expect(duplicate.opportunityId).toBe(opportunityId);
  });

  it("parks ambiguous extractions in needs_review without publishing to the catalogue", async () => {
    const t = setup();
    const user = t.withIdentity({ subject: "user-review" });
    const jobId = await user.mutation(api.ingestion.createJob, {
      sourceUrl: "https://example.org/ambiguous",
    });

    await t.mutation(internal.ingestion.publish, {
      jobId,
      decision: "needs_review",
      reasons: ["Missing evidence quote for the deadline."],
      opportunity: opportunityPayload({
        slug: "ambiguous-fellowship",
        title: "Ambiguous Fellowship",
      }),
      source: {
        ...sourcePayload,
        url: "https://example.org/ambiguous",
        canonicalUrl: "https://example.org/ambiguous",
      },
    });

    const published = await t.query(api.opportunities.list, {});
    expect(published).toHaveLength(0);

    const job = await t.query(internal.ingestion.getJobInternal, { jobId });
    expect(job?.status).toBe("needs_review");
    expect(job?.error).toMatch(/Missing evidence/);
  });

  it("updates job status through the internal mutation", async () => {
    const t = setup();
    const user = t.withIdentity({ subject: "user-status" });
    const jobId = await user.mutation(api.ingestion.createJob, { sourceUrl });

    await t.mutation(internal.ingestion.updateJob, {
      jobId,
      status: "scraping",
    });
    let job = await t.query(internal.ingestion.getJobInternal, { jobId });
    expect(job?.status).toBe("scraping");

    await t.mutation(internal.ingestion.failJob, {
      jobId,
      error: "blocked by target site",
    });
    job = await t.query(internal.ingestion.getJobInternal, { jobId });
    expect(job?.status).toBe("failed");
    expect(job?.error).toBe("blocked by target site");
  });
});
