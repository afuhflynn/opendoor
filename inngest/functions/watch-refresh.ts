import { NonRetriableError } from "inngest";
import { inngest } from "@/inngest/client";
import { notificationEvents, p6Call } from "@/inngest/p6-client";
import { extractOpportunity } from "@/lib/ai/extract";
import {
  FirecrawlError,
  type ScrapedPage,
  scrapeUrl,
} from "@/lib/research/firecrawl";
import { toOpportunityArgs } from "@/lib/research/publish-payload";
import { serviceCall } from "@/lib/research/serviceClient";
import { inspectHttpUrl } from "@/lib/research/ssrf";
import { validateExtraction } from "@/lib/research/validate";
import { extractWatchFallback } from "@/lib/research/watch-fallback";

const SOURCE_EVENT = "opendoor/watch.source.refresh";
type Source = { sourceId: string; domain: string };

function sourceEvents(sources: Source[]) {
  return sources.map((source) => ({ name: SOURCE_EVENT, data: { ...source } }));
}

/** Scheduler and manual fan-out. Inngest is the single default watch driver. */
export const watchRefresh = inngest.createFunction(
  {
    id: "watch-refresh",
    retries: 2,
    triggers: [{ cron: "0 */6 * * *" }, { event: "opendoor/watch.refresh" }],
  },
  async ({ event, step }) => {
    if ((process.env.WATCH_DRIVER || "inngest") !== "inngest") {
      return { status: "disabled" };
    }
    const manual = event.name === "opendoor/watch.refresh";
    if (manual) {
      const input = (event.data as { sources?: unknown }).sources;
      if (
        !Array.isArray(input) ||
        input.length > 20 ||
        !input.every(
          (s) =>
            s &&
            typeof s === "object" &&
            typeof s.sourceId === "string" &&
            typeof s.domain === "string",
        )
      ) {
        throw new NonRetriableError("Invalid manual watch request.");
      }
      if (input.length > 0) {
        await step.sendEvent(
          "queue-manual-checks",
          sourceEvents(input as Source[]),
        );
      }
      return { queued: input.length };
    }

    let cursor: string | null = null;
    let queued = 0;
    for (let page = 0; page < 500 && queued < 200; page++) {
      const currentCursor: string | null = cursor;
      const result: { sources: Source[]; cursor: string; isDone: boolean } =
        await step.run(`select-due-sources-${page}`, () =>
          p6Call<{ sources: Source[]; cursor: string; isDone: boolean }>(
            "watchSelectDue",
            {
              paginationOpts: { numItems: 30, cursor: currentCursor },
            },
          ),
        );
      const selected = result.sources.slice(0, 200 - queued);
      if (selected.length) {
        await step.sendEvent(`queue-checks-${page}`, sourceEvents(selected));
        queued += selected.length;
      }
      if (result.isDone) break;
      cursor = result.cursor;
    }
    return { queued };
  },
);

type Claimed = {
  sourceId: string;
  opportunityId: string;
  url: string;
  domain: string;
  contentHash: string;
  previousMarkdown: string;
} | null;

export const watchRefreshSource = inngest.createFunction(
  {
    id: "watch-refresh-source",
    retries: 2,
    triggers: { event: SOURCE_EVENT },
    concurrency: [{ limit: 4 }, { limit: 1, key: "event.data.domain" }],
    onFailure: async ({ event }) => {
      const sourceId = (event.data.event.data as { sourceId?: string })
        .sourceId;
      if (sourceId) {
        await p6Call("watchFailure", {
          sourceId,
          message: "The source could not be checked. Try again later.",
        });
      }
    },
  },
  async ({ event, step }) => {
    const sourceId = (event.data as { sourceId?: unknown }).sourceId;
    if (typeof sourceId !== "string" || !sourceId) {
      throw new NonRetriableError("Invalid watch source.");
    }
    const source: Claimed = await step.run("claim-source", () =>
      p6Call<Claimed>("watchClaim", { sourceId }),
    );
    if (!source) return { status: "skipped" };

    const scrape: { page?: ScrapedPage; error?: string } = await step.run(
      "scrape-source",
      async () => {
        if (!inspectHttpUrl(source.url).ok) {
          return { error: "The source URL is not a public http(s) address." };
        }
        if (!process.env.FIRECRAWL_API_KEY) {
          return { error: "Source checking is not configured." };
        }
        try {
          await serviceCall("/service/quota/consume", {
            key: "firecrawl:global",
            period: "day",
            cost: 1,
          });
        } catch (error) {
          if (error instanceof Error && /budget/i.test(error.message)) {
            return { error: "Research budget exhausted. Try again later." };
          }
          throw error;
        }
        try {
          return { page: await scrapeUrl(source.url) };
        } catch (error) {
          if (
            error instanceof FirecrawlError &&
            ["blocked", "not_found", "parse_error", "not_configured"].includes(
              error.code,
            )
          ) {
            return { error: `Source unavailable (${error.code}).` };
          }
          throw error;
        }
      },
    );
    if (!scrape.page) {
      await step.run("save-check-error", () =>
        p6Call("watchFailure", {
          sourceId,
          message: scrape.error ?? "Source unavailable.",
        }),
      );
      return { status: "failed" };
    }
    const page = scrape.page;
    const changed = page.contentHash !== source.contentHash;

    const extracted: {
      changes: Record<string, unknown>;
      ambiguities: string[];
    } = !changed
      ? { changes: {}, ambiguities: [] }
      : await step.run("extract-source-changes", async () => {
          if (!process.env.OPENROUTER_API_KEY) {
            const fallback = extractWatchFallback(
              source.previousMarkdown,
              page.markdown,
            );
            return {
              changes: fallback.changes,
              ambiguities: fallback.ambiguities,
            };
          }
          const extraction = await extractOpportunity({
            url: source.url,
            markdown: page.markdown,
          });
          const outcome = validateExtraction(extraction.raw, source.url);
          if (!outcome.opportunity) {
            return {
              changes: {},
              ambiguities: [
                "The updated source could not be extracted reliably.",
              ],
            };
          }
          const args = toOpportunityArgs(
            outcome.opportunity,
            outcome.decision,
          ) as Record<string, unknown>;
          // Ignore fields the new extraction omitted; omission alone is not
          // proof that the publisher removed the information.
          const changes: Record<string, unknown> = {};
          const omitted: string[] = [];
          for (const [key, value] of Object.entries(args)) {
            if (
              ["slug", "status", "isDemo", "verificationStatus"].includes(key)
            ) {
              continue;
            }
            if (
              value === undefined ||
              value === "" ||
              (Array.isArray(value) && value.length === 0)
            ) {
              continue;
            }
            changes[key] = value;
          }
          if (!extraction.raw.applicationUrl) delete changes.applicationUrl;
          if (
            extraction.raw.deadline.kind === "unknown" &&
            !extraction.raw.deadline.date
          ) {
            delete changes.deadlineType;
          }
          if (extraction.raw.fundingType === "unknown") {
            delete changes.fundingType;
          }
          if (extraction.raw.category === "other") delete changes.category;
          if (
            !extraction.raw.eligibleCountries &&
            !extraction.raw.countries.length
          ) {
            delete changes.nationalityRules;
            delete changes.locationScope;
          }
          for (const ambiguity of extraction.raw.ambiguities) {
            omitted.push(`Ambiguity — ${ambiguity.field}: ${ambiguity.note}`);
          }
          const closure = extractWatchFallback(
            source.previousMarkdown,
            page.markdown,
          ).changes.status;
          if (closure === "closed") changes.status = "closed";
          return { changes, ambiguities: omitted.slice(0, 10) };
        });

    const result = await step.run("save-source-change", () =>
      p6Call<{ state: string; deliveryIds: string[] }>("watchRecord", {
        sourceId,
        previousContentHash: source.contentHash,
        contentHash: page.contentHash,
        ...(changed ? { markdown: page.markdown.slice(0, 50_000) } : {}),
        ...extracted,
      }),
    );
    if (result.deliveryIds.length) {
      await step.sendEvent(
        "dispatch-source-changes",
        notificationEvents(result.deliveryIds),
      );
    }
    return { status: result.state };
  },
);
