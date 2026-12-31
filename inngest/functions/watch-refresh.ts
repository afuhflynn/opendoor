import { inngest } from "@/inngest/client";
import { FirecrawlError, scrapeUrl } from "@/lib/research/firecrawl";
import { serviceCall } from "@/lib/research/serviceClient";

type DueSource = {
  sourceId: string;
  opportunityId: string;
  url: string;
  canonicalUrl: string;
  contentHash?: string;
  checkIntervalHours: number;
  opportunityTitle: string;
};

export const watchRefresh = inngest.createFunction(
  {
    id: "watch-refresh",
    retries: 1,
    triggers: [
      { cron: "0 */6 * * *" }, // every 6 hours
      { event: "opendoor/watch.refresh.requested" },
    ],
  },
  async ({ step }) => {
    const sources = await step.run("load-due-sources", () =>
      serviceCall<DueSource[]>("/service/watch/due", { limit: 15 }),
    );

    let checked = 0;
    let changed = 0;

    for (const source of sources) {
      const result = await step.run(`refresh:${source.sourceId}`, async () => {
        try {
          const page = await scrapeUrl(source.url);
          const isChanged =
            !!source.contentHash && source.contentHash !== page.contentHash;
          await serviceCall("/service/watch/record", {
            sourceId: source.sourceId,
            contentHash: page.contentHash,
            changed: isChanged,
            changeSummary: isChanged
              ? `Source page changed for "${source.opportunityTitle}".`
              : undefined,
          });
          return { ok: true as const, changed: isChanged };
        } catch (error) {
          // Record the check attempt so we don't hot-loop a broken source.
          const message =
            error instanceof FirecrawlError
              ? `Refresh failed (${error.code})`
              : "Refresh failed";
          await serviceCall("/service/watch/record", {
            sourceId: source.sourceId,
            changed: false,
            changeSummary: undefined,
          }).catch(() => null);
          return { ok: false as const, changed: false, error: message };
        }
      });

      checked += 1;
      if (result.changed) changed += 1;
    }

    return { due: sources.length, checked, changed };
  },
);
