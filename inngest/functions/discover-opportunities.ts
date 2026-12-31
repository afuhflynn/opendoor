import { inngest } from "@/inngest/client";
import { EVENT_NAMES } from "@/lib/contracts/events";
import { canonicalizeUrl } from "@/lib/research/dedupe";
import { FirecrawlError, searchWeb } from "@/lib/research/firecrawl";
import { serviceCall } from "@/lib/research/serviceClient";

type ProfileSummary = {
  userId: string;
  fieldOfStudy?: string;
  careerGoals?: string;
  interests: string[];
  country?: string;
};

const MAX_PROFILES = 40;
const MAX_QUERIES = 6;
const MAX_URLS_PER_QUERY = 5;
const MAX_JOBS_PER_RUN = 12;

function buildQueries(profiles: ProfileSummary[]): string[] {
  const tokens = new Set<string>();
  for (const p of profiles) {
    if (p.fieldOfStudy) tokens.add(p.fieldOfStudy.toLowerCase());
    for (const interest of p.interests ?? []) {
      const v = interest.toLowerCase().trim();
      if (v) tokens.add(v);
    }
    // Pull a couple of meaningful words from career goals.
    const goalWords = (p.careerGoals ?? "")
      .toLowerCase()
      .split(/[^a-z0-9+]+/)
      .filter((w) => w.length >= 5)
      .slice(0, 3);
    for (const w of goalWords) tokens.add(w);
  }

  // Prefer concrete, opportunity-oriented queries.
  const seeds = Array.from(tokens).slice(0, 8);
  const base = [
    "student scholarships 2026 apply",
    "undergraduate internships summer 2026",
    "tech fellowships students 2026",
    "research grants students 2026",
    "hackathons students 2026",
  ];

  const personalized = seeds
    .slice(0, 4)
    .map((t) => `${t} scholarship fellowship internship 2026 apply`);

  const all = [...personalized, ...base];
  // Deduplicate while preserving order.
  const seen = new Set<string>();
  const out: string[] = [];
  for (const q of all) {
    const k = q.trim().toLowerCase();
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(q);
    if (out.length >= MAX_QUERIES) break;
  }
  return out;
}

function isGoodOpportunityUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    const host = u.hostname.toLowerCase();
    // Skip obvious non-opportunity destinations.
    const blocked = [
      "youtube.com",
      "www.youtube.com",
      "youtu.be",
      "wikipedia.org",
      "en.wikipedia.org",
      "facebook.com",
      "twitter.com",
      "x.com",
      "instagram.com",
      "linkedin.com",
      "reddit.com",
    ];
    if (blocked.some((b) => host === b || host.endsWith(`.${b}`))) return false;
    return true;
  } catch {
    return false;
  }
}

export const discoverOpportunities = inngest.createFunction(
  {
    id: "discover-opportunities",
    retries: 1,
    triggers: [
      { cron: "0 6 * * *" }, // daily 06:00 UTC
      { event: "opendoor/discovery.requested" },
    ],
  },
  async ({ step }) => {
    const profiles = await step.run("load-profiles", () =>
      serviceCall<ProfileSummary[]>("/service/profiles/completed", {
        limit: MAX_PROFILES,
      }),
    );

    // Even with no profiles, run a small curated discovery (platform baseline).
    const queries = buildQueries(profiles);

    const discovered: string[] = [];
    for (const query of queries) {
      const results = await step.run(
        `search:${query.slice(0, 40)}`,
        async () => {
          try {
            const res = await searchWeb(query, { limit: MAX_URLS_PER_QUERY });
            return res.results ?? [];
          } catch (error) {
            if (error instanceof FirecrawlError) {
              return [] as {
                url: string;
                title?: string;
                description?: string;
              }[];
            }
            return [] as {
              url: string;
              title?: string;
              description?: string;
            }[];
          }
        },
      );

      for (const r of results) {
        const url = typeof r?.url === "string" ? r.url : null;
        if (!url || !isGoodOpportunityUrl(url)) continue;
        discovered.push(canonicalizeUrl(url));
      }
    }

    // Dedupe discovered URLs and cap.
    const unique = Array.from(new Set(discovered)).slice(0, MAX_JOBS_PER_RUN);

    let created = 0;
    const jobIds: string[] = [];
    for (const sourceUrl of unique) {
      const job = await step.run(
        `enqueue:${sourceUrl.slice(0, 60)}`,
        async () => {
          // Dedup against existing published/ingested sources by canonical URL.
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
              kind: "search",
            },
          );
          return { skipped: false as const, jobId: res.jobId };
        },
      );

      if (!job.skipped && "jobId" in job && job.jobId) {
        jobIds.push(job.jobId);
        created += 1;
        await step.sendEvent(`emit-submit:${job.jobId}`, {
          name: EVENT_NAMES.opportunitySubmit,
          data: {
            jobId: job.jobId,
            sourceUrl,
            kind: "search" as const,
            userId: "system:discovery",
          },
        });
      }
    }

    return {
      profilesConsidered: profiles.length,
      queries,
      discovered: unique.length,
      jobsCreated: created,
      jobIds,
    };
  },
);
