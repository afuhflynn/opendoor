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
- **Last updated:** 2026-12-29T13:09:16Z

## Partner evidence

- None yet.

## Log

### 2026-12-30 - Phase 3 research engine + ingestion pipeline (uncommitted at time of writing)
- **Firecrawl (partner):** `lib/research/firecrawl.ts` wraps scrape/search/parse/batchScrape with Zod normalization and classified errors; live `scrape("https://example.com")` succeeded with the dev `FIRECRAWL_API_KEY` (markdown returned). SSRF guard (`lib/research/ssrf.ts`) blocks private/link-local/metadata/localhost/credential URLs.
- **Convex (partner):** added `researchQuota` table + day/month quota functions, `ingestionJobs` lifecycle functions, `opportunitySources`/`opportunitySnapshots` writes inside the publish mutation, secret-guarded HTTP action routes under `/service/*` (`x-service-secret`, constant-time compare; live 401 without/wrong secret, 200 for dedupe), and `convex/p3.test.ts` coverage.
- **Inngest:** `ingest-opportunity` workflow implements load → dedupe → quota → scrape → AI extract → deterministic validate → publish/needs_review → emit `opportunity.published`; served at `/api/inngest` alongside the onboarding follow-up.
- **AI:** OpenRouter free-first chain (`lib/ai/models.ts`, `provider.ts`) with `generateObject` extraction and untrusted-content delimiters; live AI smoke still blocked because `OPENROUTER_API_KEY` is empty in `.env.local`.
- **UI:** authenticated `POST /api/opportunities/submit` (Arcjet + Zod + SSRF + job + event), submit-URL dialog with live Convex job status and retry, and an allowlisted `/review` queue with approve/archive.
- **Quality:** 75 Vitest/convex-test tests pass, `pnpm typecheck`, `pnpm lint`, `pnpm build`, and `npx convex dev --once` (with deploy-time typecheck) all green.

### 2026-12-29 - 4b87dfe
Scaffolded the Next.js 16.5.3 project with React 19.3.1, strict TypeScript, Tailwind CSS v4, and Biome linting. The app is still the default create-next-app starter; no Convex directory, schema, or partner integration exists yet (`package.json`, `app/page.tsx`, `app/layout.tsx`, `next.config.ts`, `biome.json`, `tsconfig.json`).
