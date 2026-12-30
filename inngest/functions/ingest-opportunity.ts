import { NonRetriableError } from "inngest";
import { inngest } from "@/inngest/client";
import { type ExtractionRun, extractOpportunity } from "@/lib/ai/extract";
import { AiProviderError } from "@/lib/ai/provider";
import type { ExtractedOpportunity } from "@/lib/contracts/ai";
import {
  EVENT_NAMES,
  opportunitySubmitEventSchema,
} from "@/lib/contracts/events";
import { canonicalizeUrl } from "@/lib/research/dedupe";
import {
  FirecrawlError,
  type ScrapedPage,
  scrapeUrl,
} from "@/lib/research/firecrawl";
import { serviceCall } from "@/lib/research/serviceClient";
import { validateExtraction } from "@/lib/research/validate";

/**
 * ingest-opportunity workflow (BUILD_PLAN §10.2).
 *
 * load job -> URL dedupe -> quota -> scrape -> extract -> validate ->
 * publish / needs_review -> emit opportunity.published.
 *
 * All Convex access goes through secret-guarded /service/* HTTP endpoints so
 * the workflow stays outside the Convex runtime.
 */

type JobStatus =
  | "queued"
  | "scraping"
  | "extracting"
  | "validating"
  | "needs_review"
  | "published"
  | "failed";

type DedupeResult = {
  duplicate: boolean;
  opportunityId?: string;
  reason?: string;
};

type PublishResult = { opportunityId: string };

async function updateJob(
  jobId: string,
  status: JobStatus,
  extra: { error?: string; opportunityId?: string } = {},
) {
  await serviceCall("/service/jobs/update", { jobId, status, ...extra });
}

/** Strip AI-only fields and attach the status the Convex validator expects. */
function toOpportunityArgs(
  opp: ExtractedOpportunity,
  decision: "published" | "needs_review",
) {
  return {
    slug: opp.slug,
    title: opp.title,
    organization: opp.organization,
    category: opp.category,
    summary: opp.summary,
    description: opp.description,
    locationScope: opp.locationScope,
    countries: opp.countries,
    workModes: opp.workModes,
    fundingType: opp.fundingType,
    fundingDetails: opp.fundingDetails,
    benefits: opp.benefits,
    requiredDocuments: opp.requiredDocuments,
    educationLevels: opp.educationLevels,
    fieldsOfStudy: opp.fieldsOfStudy,
    ageMin: opp.ageMin,
    ageMax: opp.ageMax,
    experienceYearsMin: opp.experienceYearsMin,
    graduationYearMin: opp.graduationYearMin,
    graduationYearMax: opp.graduationYearMax,
    nationalityRules: opp.nationalityRules,
    restrictions: opp.restrictions,
    deadlineType: opp.deadlineType,
    deadlineAt: opp.deadlineAt,
    applicationUrl: opp.applicationUrl,
    instructions: opp.instructions,
    status: decision,
    verificationStatus: decision === "published" ? "verified" : "needs_review",
  };
}

export const ingestOpportunity = inngest.createFunction(
  {
    id: "ingest-opportunity",
    retries: 2,
    triggers: { event: EVENT_NAMES.opportunitySubmit },
  },
  async ({ event, step }) => {
    const parsedEvent = opportunitySubmitEventSchema.safeParse(event.data);
    if (!parsedEvent.success) {
      throw new NonRetriableError(
        `Invalid opportunity.submit event: ${parsedEvent.error.issues[0]?.message}`,
      );
    }
    const input = parsedEvent.data;
    const jobId = input.jobId;
    const canonicalUrl = canonicalizeUrl(input.sourceUrl);

    // 1. Load job (also proves the service secret + job exist).
    const job = await step.run("load-job", async () => {
      return await serviceCall<{ _id: string; status: string } | null>(
        "/service/jobs/get",
        { jobId },
      );
    });
    if (!job) {
      throw new NonRetriableError(`Ingestion job ${jobId} not found.`);
    }

    // 2. URL-level dedupe before spending a scrape credit.
    const urlDedupe = await step.run("dedupe-url", async () => {
      return await serviceCall<DedupeResult>("/service/opportunities/dedupe", {
        canonicalUrl,
        title: "",
        organization: "",
      });
    });
    if (urlDedupe.duplicate && urlDedupe.opportunityId) {
      await step.run("link-duplicate", () =>
        updateJob(jobId, "published", {
          opportunityId: urlDedupe.opportunityId,
        }),
      );
      return { duplicate: true, opportunityId: urlDedupe.opportunityId };
    }

    // 3. Research budget guard (best-effort; caps are high).
    await step.run("quota-check", async () => {
      try {
        await serviceCall("/service/quota/consume", {
          key: "firecrawl:global",
          period: "day",
          cost: 1,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (/budget/i.test(message)) {
          await updateJob(jobId, "failed", {
            error: "Research budget exhausted. Try again later.",
          });
          throw new NonRetriableError(message);
        }
        console.warn("[ingest] quota check failed (continuing)", message);
      }
    });

    // 4. Scrape.
    await step.run("status-scraping", () => updateJob(jobId, "scraping"));
    let page: ScrapedPage;
    try {
      page = await step.run("scrape", () => scrapeUrl(input.sourceUrl));
    } catch (error) {
      if (error instanceof FirecrawlError) {
        if (
          error.code === "blocked" ||
          error.code === "not_found" ||
          error.code === "parse_error" ||
          error.code === "not_configured"
        ) {
          await updateJob(jobId, "failed", {
            error: `Scrape failed (${error.code}): ${error.message}`,
          });
          return { failed: true, stage: "scrape", code: error.code };
        }
      }
      // rate_limited / timeout / unknown: let Inngest retry.
      throw error;
    }

    // 5. Extract with the free-model chain.
    await step.run("status-extracting", () => updateJob(jobId, "extracting"));
    let extraction: ExtractionRun;
    try {
      extraction = await step.run("extract", () =>
        extractOpportunity({ url: input.sourceUrl, markdown: page.markdown }),
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (error instanceof AiProviderError && error.code === "not_configured") {
        await updateJob(jobId, "failed", {
          error:
            "AI extraction is not configured (OPENROUTER_API_KEY missing).",
        });
        return { failed: true, stage: "extract", code: "not_configured" };
      }
      // Model chain exhausted / invalid output: park for review rather than
      // retrying forever — the raw page is still reachable via source URL.
      await updateJob(jobId, "needs_review", {
        error: `Extraction failed after retries: ${message}`.slice(0, 1900),
      });
      return { needsReview: true, stage: "extract" };
    }

    // 6. Deterministic validation + evidence coverage.
    await step.run("status-validating", () => updateJob(jobId, "validating"));
    const outcome = validateExtraction(extraction.raw, input.sourceUrl);

    if (!outcome.opportunity) {
      await updateJob(jobId, "needs_review", {
        error: outcome.reasons.join(" | ").slice(0, 1900),
      });
      return { needsReview: true, stage: "validate" };
    }

    // 6b. Fuzzy dedupe now that title/org/deadline are known.
    const fuzzyDedupe = await step.run("dedupe-fuzzy", () =>
      serviceCall<DedupeResult>("/service/opportunities/dedupe", {
        canonicalUrl,
        title: outcome.opportunity?.title ?? "",
        organization: outcome.opportunity?.organization ?? "",
        deadlineAt: outcome.opportunity?.deadlineAt,
      }),
    );
    if (fuzzyDedupe.duplicate && fuzzyDedupe.opportunityId) {
      await step.run("link-fuzzy-duplicate", () =>
        updateJob(jobId, "published", {
          opportunityId: fuzzyDedupe.opportunityId,
        }),
      );
      return { duplicate: true, opportunityId: fuzzyDedupe.opportunityId };
    }

    // 7. Publish (or park in needs_review) via the service endpoint.
    const opportunity = outcome.opportunity;
    const publisherDomain = (() => {
      try {
        return new URL(input.sourceUrl).hostname.replace(/^www\./, "");
      } catch {
        return "unknown";
      }
    })();

    const publishResult = await step.run("publish", () =>
      serviceCall<PublishResult>("/service/opportunities/publish", {
        jobId,
        decision: outcome.decision,
        reasons: outcome.reasons,
        opportunity: toOpportunityArgs(opportunity, outcome.decision),
        source: {
          url: input.sourceUrl,
          canonicalUrl,
          publisherDomain,
          title: page.title ?? opportunity.title,
          contentHash: page.contentHash,
          extractedMarkdown: page.markdown.slice(0, 50_000),
          evidence: opportunity.evidence,
        },
      }),
    );

    // 8. Notify downstream (match-users etc. land in later phases).
    await step.run("emit-published", async () => {
      await inngest.send({
        name: EVENT_NAMES.opportunityPublished,
        data: {
          opportunityId: publishResult.opportunityId,
          publishedAt: Date.now(),
          sourceUrl: input.sourceUrl,
        },
      });
    });

    return {
      opportunityId: publishResult.opportunityId,
      decision: outcome.decision,
      model: extraction.model,
    };
  },
);
