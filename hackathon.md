# Hackathon log

- **Project:** convex-build-break-w3
- **Event:** Build Break
- **What it does:** Not documented yet
- **Live app:** not deployed
- **Repo:** none
- **Frontend:** not deployed
- **Convex deployment:** not deployed
- **Components:** none
- **Partner stack:** none yet
- **Convex features:** none yet
- **Auth:** none
- **AI models:** none
- **Started:** 2026-12-29T13:09:16Z
- **Last updated:** 2026-12-30T17:44:00Z

## Partner evidence

- None yet.

## Log

### 2026-12-30 - Phase 3 research engine + ingestion pipeline
- **Firecrawl (partner):** `lib/research/firecrawl.ts` wraps scrape/search/parse/batchScrape with Zod normalization and classified errors; live `scrape("https://example.com")` succeeded with the dev `FIRECRAWL_API_KEY`. SSRF guard blocks private/link-local/metadata/localhost/credential URLs.
- **Convex (partner):** `researchQuota` day/month buckets, `ingestionJobs` lifecycle, `opportunitySources`/`opportunitySnapshots` writes in publish mutation, secret-guarded `/service/*` HTTP routes (`x-service-secret`, constant-time compare; live 401 without/wrong secret, 200 for dedupe), plus `/service/jobs/create` and `/service/review/list` for system-driven ingestion/tooling. `convex/p3.test.ts` covers job/publish/dedupe/needs_review.
- **Inngest:** `ingest-opportunity` workflow (load → dedupe → quota → scrape → AI extract → deterministic validate → publish/needs_review → emit `opportunity.published`) served at `/api/inngest`.
- **AI:** OpenRouter free-first chain (`lib/ai/models.ts`, `provider.ts`) using `generateObject` with untrusted-content delimiters. Stale default model IDs refreshed to currently-available free models (2026-12-30); model chain is env-overridable (`OPENROUTER_EXTRACTION_MODELS`).
- **Live smoke (real Firecrawl + real OpenRouter, dev Convex `silent-gazelle-129`):** real URLs scraped/extracted/validated and published through the service path with source/evidence/snapshot/timestamps: HFG Fellowship 2027 (UCT), African STARS ATT Fellowship 2027, Amplify Girls Thriving Girls Fellowship 2027. Ambiguous/missing-evidence extractions correctly landed in `needs_review` with reasons (review queue). Bad/unsafe URLs rejected by SSRF/submit contract. Free-tier models were intermittently rate-limited/timed out; paid/higher-limit models will make extraction faster and more consistently `published` (supports `OPENROUTER_EXTRACTION_MODELS` / `AI_ALLOW_PAID`).
- **UI:** authenticated `/api/opportunities/submit` (Arcjet + Zod + SSRF + job + event), submit-URL dialog with live Convex job status/retry, allowlisted `/review` queue.
- **Quality:** 75 tests pass; `pnpm typecheck`, `pnpm lint`, `pnpm build`, `npx convex dev --once` green.

### 2026-12-29 - 4b87dfe
Scaffolded the Next.js 16.5.3 project with React 19.3.1, strict TypeScript, Tailwind CSS v4, and Biome linting. The app is still the default create-next-app starter; no Convex directory, schema, or partner integration exists yet (`package.json`, `app/page.tsx`, `app/layout.tsx`, `next.config.ts`, `biome.json`, `tsconfig.json`).
