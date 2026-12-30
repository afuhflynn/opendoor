import { NonRetriableError } from "inngest";
import { z } from "zod";
import { inngest } from "@/inngest/client";
import { EVENT_NAMES } from "@/lib/contracts/events";
import { FirecrawlError, searchWeb } from "@/lib/research/firecrawl";
import { serviceCall } from "@/lib/research/serviceClient";
import { inspectHttpUrl } from "@/lib/research/ssrf";

const eventSchema = z.object({
  searchId: z.string().min(1),
  query: z.string().trim().min(3).max(300),
  userId: z.string().min(1),
});

type UpdateResult = {
  userId: string;
  jobs: { jobId: string; sourceUrl: string }[];
};

function update(body: Record<string, unknown>) {
  return serviceCall<UpdateResult>("/service/copilot/web-search", body);
}

/** Queued Firecrawl discovery; discovered URLs use the normal ingestion flow. */
export const copilotWebResearch = inngest.createFunction(
  {
    id: "copilot-web-research",
    retries: 1,
    triggers: { event: EVENT_NAMES.researchSearch },
    onFailure: async ({ event }) => {
      const data = eventSchema.safeParse(event.data.event.data);
      if (data.success) {
        await update({
          searchId: data.data.searchId,
          userId: data.data.userId,
          status: "failed",
          urls: [],
          error: "Web research failed. Try again later.",
        });
      }
    },
  },
  async ({ event, step }) => {
    const parsed = eventSchema.safeParse(event.data);
    if (!parsed.success) {
      throw new NonRetriableError("Invalid research search event.");
    }
    const input = parsed.data;
    const base = { searchId: input.searchId, userId: input.userId };

    const urls = await step.run("search-web", async () => {
      await update({ ...base, status: "running", urls: [] });
      try {
        await serviceCall("/service/quota/consume", {
          key: "firecrawl:global",
          period: "day",
          cost: 2,
        });
      } catch (error) {
        if (error instanceof Error && /budget/i.test(error.message)) {
          await update({
            ...base,
            status: "failed",
            urls: [],
            error: "Research budget exhausted. Try again later.",
          });
          return null;
        }
        throw error;
      }
      try {
        const found = await searchWeb(input.query, { limit: 3 });
        return found.results.flatMap((result) => {
          const safe = inspectHttpUrl(result.url);
          return safe.ok ? [safe.url.toString()] : [];
        });
      } catch (error) {
        if (
          error instanceof FirecrawlError &&
          error.code === "not_configured"
        ) {
          await update({
            ...base,
            status: "failed",
            urls: [],
            error: "Web research is not configured.",
          });
          return null;
        }
        throw error;
      }
    });

    if (urls === null) return { status: "failed" };

    const stored = await step.run("create-ingestion-jobs", () =>
      update({ ...base, status: "completed", urls }),
    );

    await step.run("queue-ingestion", async () => {
      for (const job of stored.jobs) {
        await inngest.send({
          id: `copilot-ingest-${job.jobId}`,
          name: EVENT_NAMES.opportunitySubmit,
          data: {
            jobId: job.jobId,
            sourceUrl: job.sourceUrl,
            kind: "url",
            userId: stored.userId,
          },
        });
      }
    });

    return { status: "completed", jobs: stored.jobs.length };
  },
);
