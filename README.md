# OpenDoor

> **Find opportunities that fit. Know why. Never miss a deadline.**

OpenDoor is an AI-powered opportunity discovery, eligibility intelligence, and application-tracking platform for African students, graduates, young professionals, and builders. It is being built for the **Convex Build Break — Week 3** hackathon (Dec 28, 2026 – Jan 3, 2027).

**Repository:** https://github.com/afuhflynn/opendoor  
**Build plan:** [`BUILD_PLAN.md`](./BUILD_PLAN.md) · **Task tracker:** [`TODO.md`](./TODO.md) · **Delivery workflow:** [`CONTRIBUTING.md`](./CONTRIBUTING.md) · **Hackathon log:** [`hackathon.md`](./hackathon.md)

## Project status

OpenDoor is in active development on the `main` branch. The foundation (product spec, task plan, dependency/tooling setup, and project conventions) is in place; core product features are being implemented phase-by-phase.

| Phase | Focus | Status |
| --- | --- | --- |
| P0 | Foundation, guardrails, security, design tokens | In progress |
| P1 | Auth, onboarding, 24-hour match-drop handoff | Planned |
| P2 | Data model, contracts, deterministic eligibility engine | Planned |
| P3 | Firecrawl + Inngest ingestion pipeline | Planned |
| P4 | Core product UX (browse/detail/save/apply) | Planned |
| P5 | Research Copilot (AI SDK + AI Elements) | Planned |
| P6 | Notifications, Opportunity Watch, Supermemory | Planned |
| P7 | Polish, tests, seed, deploy | Planned |
| P8 | Submission | Planned |

## The problem

Real opportunities are scattered across the web: scholarships, fellowships, grants, internships, hackathons, accelerators, and competitions. Finding them is only the first hurdle. People still need to answer:

- Is this still open?
- Am I actually eligible?
- Is it funded, and what does it cover?
- What documents and steps are required?
- What should I do next before the deadline?

## What OpenDoor is built to do

### Core product capabilities (planned)

- **Opportunity discovery** — searchable catalogue with filters for category, location, work mode, funding, education, deadline window, and eligibility state.
- **Eligibility Intelligence** — deterministic, explainable verdicts: `Eligible`, `Potentially eligible`, or `Not eligible`, with per-criterion reasons and evidence.
- **Source-backed opportunity pages** — every important claim ties back to an official source URL, evidence snippet/quote, and last-verified timestamp.
- **Application execution** — save opportunities, move through application stages, track tasks/notes/submission dates, and keep deadlines visible.
- **Opportunity Watch** — refresh tracked sources, detect meaningful changes (deadline/requirements/funding/status), and notify affected users.
- **Research Copilot** — a cited AI assistant that can search the catalogue, explain eligibility, and propose actions with user approval.
- **24-hour match drop** — after onboarding, OpenDoor sets the expectation immediately: users get a handoff screen and a scheduled first match-drop notification 24 hours later.

### Trust model

- Deterministic eligibility is the source of truth; AI explains and extracts, it does not invent eligibility outcomes.
- AI/chat answers must be grounded in stored opportunity records and cited sources.
- External web content is untrusted input (prompt-injection aware extraction and tool boundaries).
- Protected actions require authentication and ownership checks.

## Architecture

```text
Browser (Next.js App Router, React 19)
  ├─ Public pages: landing, opportunities, opportunity detail
  ├─ Authenticated app: dashboard, onboarding, saved, applications, watch, research, profile, settings
  ├─ proxy.ts: security headers + optimistic auth redirects (no DB/Arcjet)
  └─ Route handlers: Arcjet-protected chat/submit/auth endpoints
        ├─ Convex: data, realtime queries/mutations, auth component, service endpoints
        ├─ Inngest: durable ingestion, watch refresh, reminders, 24h match drop
        ├─ Firecrawl: scrape/search/extract/monitor opportunity sources
        ├─ OpenRouter (AI SDK 7): extraction + Research Copilot model routing
        ├─ Resend / Photon: email and messaging notifications
        └─ Supermemory: optional personalization context (graceful fallback)
```

### Key design decisions

- **Next.js 16 `proxy.ts`** is used for optimistic redirects and baseline security headers only. It is not the authorization layer.
- **Arcjet** runs in Next.js route handlers (Node runtime), not in `proxy.ts` and not inside Convex functions.
- **Convex** owns product data and realtime UX; **Better Auth on Convex** owns auth.
- **Inngest** is the durable workflow owner for ingestion, reminders, and scheduled follow-ups.
- **Firecrawl** is the research/ingestion engine; extracted data is validated with Zod before publish.
- **AI SDK 7** uses plain model strings/provider routing (OpenRouter) with a free-first policy (`AI_ALLOW_PAID=false` by default).

## Modern UI, performance, and data-loading strategy

OpenDoor's UI is designed to feel fast, calm, and trustworthy — especially on data-heavy pages.

### Design direction

- **Concept:** “The Field Guide at the Threshold” — editorial, evidence-first, warm utility.
- **Typography:** Fraunces (display) + Geist (UI) + Geist Mono (metadata/timestamps).
- **Visual language:** Bone & Ink light theme / Night Desk dark theme, index-card opportunity layouts, eligibility stamps, evidence receipts, clear status colors.
- **UX quality bar:** strong empty/loading/error states, keyboard accessibility, responsive layouts, reduced-motion support, and no filler UI.

### Caching and instant-loading plan

We use **both TanStack Query and Next.js caching/features** where they fit best:

- **Next.js App Router + Cache Components** (`cacheComponents`, `partialPrefetching`) for fast route shells and partial prerendering where safe.
- **Server-first rendering for public/indexable pages** (landing, opportunity catalogue/detail shells) so content is available quickly and crawlable.
- **TanStack Query** for client-side server-state workflows that benefit from cache keys, stale-while-revalidate behavior, optimistic updates, background refetch, pagination state, and Devtools visibility (filters, saved actions, pipeline interactions, chat/thread helpers).
- **Convex realtime queries** for live app data that should update immediately (ingestion status, notifications, watch updates, application state).
- **`use cache` / `cacheLife` / `cacheTag` (Next.js)** for cacheable server-side reads and explicit invalidation when we introduce server-cached data fetchers.
- **No wasted work:** dedupe requests, avoid duplicate fetches, keep auth/cookie reads out of blocking root layouts, and use route-handler/service boundaries for expensive operations.

### Skeletons, loading, and perceived performance

- Route-level `loading.tsx` and component-level skeletons shaped like real content (cards, receipts, tables, chat messages).
- Streaming/Suspense boundaries for slow sections instead of blocking whole pages.
- Optimistic UI for low-risk mutations (save/watch/task/stage updates) with rollback on failure.
- Prefetching for likely next actions (opportunity detail, dashboard tabs, next page).

### Pagination and large lists

- Opportunity discovery uses **paged or cursor-based pagination** (with URL-synced filters/sort/page) to keep responses small and predictable.
- “Load more”/infinite patterns are used only where they improve scanning (e.g. feed-like views), with explicit loading skeletons and end states.
- TanStack Table handles dense application/review views with client-side controls backed by paginated server data.
- Convex queries/mutations are designed with indexes and bounded result sets (no unbounded table scans for UI lists).

## Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router, `proxy.ts`, Cache Components, PPR) |
| UI | React 19, TypeScript (strict), Tailwind CSS v4, shadcn/ui (Base UI), Lucide, Motion, Sonner |
| Data fetching / UI state | TanStack Query, TanStack Table, React Hook Form, Zod |
| Backend | Convex (schema, queries/mutations/actions, realtime, HTTP actions) |
| Auth | Better Auth + `@convex-dev/better-auth` |
| AI | AI SDK 7, `@ai-sdk/react`, OpenRouter provider, shadcn/ui AI Elements patterns |
| Research ingestion | Firecrawl |
| Durable workflows | Inngest |
| Protection | Arcjet (route handlers only) |
| Notifications | Resend, Photon |
| Memory/personalization | Supermemory (optional, graceful fallback) |
| Testing / quality | Biome, TypeScript, Vitest, Playwright, axe/playwright (planned) |
| Deployment | Vercel + Convex Cloud + Inngest Cloud |

## Repository layout

```text
app/                  # Next.js App Router (marketing/auth/app/api routes)
components/           # UI, app shell, feature components, providers (as built)
convex/               # Convex schema/functions (planned/in progress)
inngest/              # Inngest client + durable functions (planned)
lib/                  # contracts, eligibility, research, ai, security, notifications
tests/                # unit/e2e tests (planned)
public/               # static assets
BUILD_PLAN.md         # full product/architecture plan
TODO.md               # phase checklist and progress log
CONTRIBUTING.md       # git/commit/PR workflow
hackathon.md          # Build Break evidence log
.env.example          # documented env var names (no secrets)
```

## Getting started

### Prerequisites

- Node.js 24+ (Node 22+ also supported by Next.js; Arcjet requires supported Node ranges)
- pnpm 11+
- Convex account/CLI access for backend development
- API keys for integrations you want to run locally (see `.env.example`)

### 1) Install dependencies

```bash
pnpm install
```

### 2) Configure environment variables

Copy the example file and fill in values as needed:

```bash
cp .env.example .env.local
```

See [`.env.example`](./.env.example) for every variable name, purpose, and safety notes. Never commit `.env` or `.env*.local` files.

### 3) Run the web app

```bash
pnpm dev
```

Open http://localhost:3000.

### 4) Run Convex (when Convex is initialized)

```bash
pnpm convex:dev
```

> Note: Convex initialization/deployment may require interactive login in your terminal (`npx convex dev`).

## Scripts

```bash
pnpm dev            # Start Next.js dev server
pnpm build          # Production build
pnpm start          # Start production server
pnpm lint           # Biome checks
pnpm format         # Biome format --write
pnpm typecheck      # TypeScript (no emit)
pnpm test           # Vitest run
pnpm test:watch     # Vitest watch mode
pnpm test:e2e       # Playwright tests
pnpm convex:dev     # Convex dev
pnpm convex:deploy  # Convex deploy
```

## Environment variables

All required/optional env var **names** are documented in [`.env.example`](./.env.example). Keep this file updated whenever a library/integration adds or changes configuration.

Current integration groups:

- App/URLs (`SITE_URL`, `CONVEX_SITE_URL`)
- Convex (`CONVEX_DEPLOYMENT`, `NEXT_PUBLIC_CONVEX_URL`)
- Better Auth (`BETTER_AUTH_SECRET`)
- Arcjet (`ARCJET_KEY`, `ARCJET_ENV`, `ARCJET_MODE`)
- AI/OpenRouter (`OPENROUTER_API_KEY`, `AI_ALLOW_PAID`, `AI_GATEWAY_API_KEY`)
- Firecrawl (`FIRECRAWL_API_KEY`, `RESEARCH_AGENT_ENABLED`, `WATCH_DRIVER`)
- Inngest (`INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY`, `INNGEST_DEV`)
- Resend (`RESEND_API_KEY`, `EMAIL_FROM`)
- Photon (`PHOTON_API_KEY`)
- Supermemory (`SUPERMEMORY_API_KEY`)
- Service/security (`SERVICE_SECRET`, `REVIEWER_EMAILS`)

## Quality and safety checks (target)

Before merging/deploying phases, we run:

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

Planned automated coverage includes eligibility-engine unit tests, security/helper tests, Convex ownership tests, and Playwright e2e for critical journeys.

## Contributing / delivery workflow

We commit frequently on `main` (per current project direction) and keep changes small, documented, and verifiable. See [`CONTRIBUTING.md`](./CONTRIBUTING.md) for the full workflow.

For each feature or phase:

- make focused commits with clear messages
- push to GitHub regularly
- document what changed, why, and how it was validated
- update `TODO.md` / `BUILD_PLAN.md` / `hackathon.md` when evidence changes
- open/review PRs for major phase merges when using the phase-branch flow

## Hackathon / partner integrations

OpenDoor is being built for Convex Build Break Week 3. Partner integrations are tracked honestly in [`hackathon.md`](./hackathon.md) based on real repository evidence.

Planned Build Break partner stack (as implemented): **Convex, Firecrawl, Photon, Supermemory**.  
Other tools used by the product (e.g. Arcjet, Inngest, Resend, OpenRouter) are documented as product infrastructure, not claimed as Build Break partners.

## License

No license file has been added yet.
