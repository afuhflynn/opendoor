import { inngest } from "@/inngest/client";
import { EVENT_NAMES } from "@/lib/contracts/events";
import { canonicalizeUrl } from "@/lib/research/dedupe";
import { FirecrawlError, runDeepResearchAgent } from "@/lib/research/firecrawl";
import { serviceCall } from "@/lib/research/serviceClient";

const MAX_JOBS = 8;

function isGoodOpportunityUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    const blocked = [
      "youtube.com",
      "youtu.be",
      "wikipedia.org",
      "facebook.com",
      "twitter.com",
      "x.com",
      "instagram.com",
      "linkedin.com",
      "reddit.com",
    ];
    return !blocked.some((b) => host === b || host.endsWith(`.${b}`));
  } catch {
    return false;
  }
}

export const deepResearch = inngest.createFunction(
  {
    id: "deep-research-opportunity",
    retries: 1,
    concurrency: [{ limit: 2 }],
    triggers: [{ event: EVENT_NAMES.deepResearchRequested }],
  },
  async ({ event, step }) => {
    if (process.env.RESEARCH_AGENT_ENABLED !== "true") {
      return {
        skipped: true as const,
        reason: "RESEARCH_AGENT_ENABLED is not true",
      };
    }

    const { query, userId, maxCredits } = event.data;

    const result = await step.run("run-firecrawl-agent", async () => {
      try {
        return await runDeepResearchAgent(query, {
          maxCredits: maxCredits ?? 25,
          timeoutSeconds: 120,
        });
      } catch (error) {
        if (error instanceof FirecrawlError) {
          return {
            query,
            leads: [],
            notes: `Deep research failed (${error.code}): ${error.message}`,
            errorCode: error.code,
          };
        }
        throw error;
      }
    });

    const leads = "leads" in result ? result.leads : [];
    const uniqueUrls = Array.from(
      new Set(
        leads
          .filter((lead): lead is NonNullable<typeof lead> => lead != null)
          .map((lead) => lead.url)
          .filter(
            (url): url is string =>
              typeof url === "string" && isGoodOpportunityUrl(url),
          )
          .map((url) => canonicalizeUrl(url)),
      ),
    ).slice(0, MAX_JOBS);

    let jobsCreated = 0;
    const jobIds: string[] = [];
    for (const sourceUrl of uniqueUrls) {
      const job = await step.run(
        `enqueue:${sourceUrl.slice(0, 60)}`,
        async () => {
          const dedupe = await serviceCall<{
            duplicate: boolean;
            opportunityId?: string;
          }>("/service/opportunities/dedupe", {
            canonicalUrl: sourceUrl,
            title: "",
            organization: "",
          });
          if (dedupe.duplicate) return { skipped: true as const };

          const res = await serviceCall<{ jobId: string }>(
            "/service/jobs/create",
            {
              sourceUrl,
              kind: "deep_research",
            },
          );
          return { skipped: false as const, jobId: res.jobId };
        },
      );

      if (!job.skipped && "jobId" in job && job.jobId) {
        jobIds.push(job.jobId);
        jobsCreated += 1;
        await step.sendEvent(`emit-submit:${job.jobId}`, {
          name: EVENT_NAMES.opportunitySubmit,
          data: {
            jobId: job.jobId,
            sourceUrl,
            kind: "deep_research" as const,
            userId,
          },
        });
      }
    }

    return {
      skipped: false as const,
      query,
      leadsFound: leads.length,
      urlsEnqueued: uniqueUrls.length,
      jobsCreated,
      jobIds,
      notes: "notes" in result ? result.notes : undefined,
      errorCode: "errorCode" in result ? result.errorCode : undefined,
    };
  },
);
