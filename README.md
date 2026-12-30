# OpenDoor

> **Find opportunities that fit. Know why. Never miss a deadline.**

OpenDoor is an AI-powered opportunity discovery, eligibility intelligence, and application-tracking platform for African students, graduates, young professionals, and builders. It is being built for the **Convex Build Break — Week 3** hackathon (Dec 28, 2026 – Jan 3, 2027).

**Draft:** this README describes the project as of the P7 test and documentation preparation. Replace the bracketed placeholders and refresh the status notes before submission.

- **Live app:** [Live URL — add after deployment]
- **Demo video:** [Demo video URL — add after recording, up to 3 minutes]
- **Build plan:** [BUILD_PLAN.md](./BUILD_PLAN.md) · **Tasks:** [TODO.md](./TODO.md)

## Screenshots

<!-- Replace these comments with screenshots from the deployed app. -->
<!-- ![OpenDoor onboarding](./docs/screenshots/onboarding.png) -->
<!-- ![OpenDoor opportunity discovery and eligibility](./docs/screenshots/discovery.png) -->
<!-- ![OpenDoor dashboard](./docs/screenshots/dashboard.png) -->

[Screenshots — onboarding, opportunity discovery with eligibility details, and dashboard]

## What OpenDoor does

Scholarships, fellowships, grants, internships, hackathons, accelerators, and competitions are scattered across the web. OpenDoor helps people work out whether an opportunity is still open, whether they are eligible, what it funds, and what to do before the deadline.

- **Accounts and onboarding.** Users sign up with email and password, verify their email, and complete a five-step profile. The handoff screen shows when their first match drop is scheduled, 24 hours later.
- **Opportunity ingestion.** Users submit a public URL. Firecrawl retrieves the source, an AI model extracts structured details, and the pipeline validates and deduplicates the result. Incomplete or ambiguous results go to a review queue.
- **Eligibility Intelligence.** A deterministic engine returns `Eligible`, `Potentially eligible`, or `Not eligible`, with reasons for each criterion. A separate relevance score ranks opportunities against the user's skills, interests, and preferences.
- **Applications and notifications.** The Convex backend stores saved opportunities, applications, tasks, and notifications, scoped to each user.

Full discovery, saved-opportunity, and application screens (P4), the cited Research Copilot (P5), and notification delivery, Opportunity Watch, and Supermemory (P6) are separate phases. [Update this paragraph after those phases are merged.]

### Trust model

- Deterministic eligibility is the source of truth. AI extracts and explains information; it does not decide eligibility.
- Opportunity details are tied to stored sources and evidence.
- External web content is treated as untrusted input.
- Protected actions require authentication and ownership checks in Convex. `proxy.ts` only performs optimistic redirects and adds security headers.

## Architecture

```text
Browser
  │
  ├─ Next.js 16 App Router (React 19)
  │    ├─ proxy.ts          security headers and optimistic auth redirects
  │    ├─ /api/auth         Better Auth, Arcjet protection
  │    ├─ /api/onboarding   saves the profile and schedules follow-up
  │    └─ /api/opportunities/submit
  │         checks the session, Arcjet, and URL safety, then starts ingestion
  │
  ├─ Convex                 profiles, opportunities, eligibility assessments,
  │   ▲                     saved items, applications, notifications, auth
  │   │ realtime queries and mutations
  │
  └─ Inngest                durable ingestion and onboarding follow-up
       │
       ├─ Firecrawl         retrieve opportunity pages
       ├─ OpenRouter        extract structured opportunity data
       └─ Convex HTTP API   publish opportunities, record job status
```

### Ingestion flow

1. A signed-in user submits an opportunity URL to `/api/opportunities/submit`.
2. The route validates the URL, rejects local and private addresses, creates an ingestion job, and sends an Inngest event.
3. Inngest retrieves the page with Firecrawl and extracts structured data through OpenRouter.
4. The pipeline checks the extraction and its evidence, looks for duplicates, and either publishes the opportunity or sends it to `/review`.
5. Publishing recomputes eligibility assessments for onboarded users.

### Integrations

| Integration | Purpose | Where |
| --- | --- | --- |
| Convex | Database, realtime queries, mutations, HTTP service endpoints, rate limiting | `convex/` |
| Better Auth | Email/password accounts, email verification, password reset, sessions | `convex/auth.ts`, `lib/auth-server.ts` |
| Firecrawl | Retrieving and searching opportunity sources | `lib/research/` |
| Inngest | Durable ingestion and onboarding follow-up jobs | `inngest/`, `app/api/inngest/route.ts` |
| OpenRouter + AI SDK 7 | Structured extraction using a free-first model chain with fallback | `lib/ai/` |
| Arcjet | Shield, bot detection, and rate limits in Next.js route handlers | `lib/security/arcjet.ts` |
| Resend | Verification and password-reset emails; later reminder emails | `convex/auth.ts`, `lib/notifications/email.ts` |
| Photon | Planned delivery to Telegram or WhatsApp | P6 |
| Supermemory | Planned optional personalization memory | P6 |

The UI uses Next.js 16, React 19, TypeScript, Tailwind CSS v4, and shadcn/ui with Base UI, plus TanStack Query, React Hook Form, and Zod.

## Local setup

### Prerequisites

- Node.js 24+ (the project is developed on Node 24)
- pnpm 11+
- A Convex account, or an anonymous local Convex deployment

### 1. Install dependencies

```bash
git clone https://github.com/afuhflynn/opendoor.git
cd opendoor
pnpm install
```

### 2. Start Convex

In a separate terminal:

```bash
# Use a Convex account
pnpm convex:dev

# Or run entirely on this machine without an account
CONVEX_AGENT_MODE=anonymous pnpm convex:dev
```

This writes `CONVEX_DEPLOYMENT`, `NEXT_PUBLIC_CONVEX_URL`, and `NEXT_PUBLIC_CONVEX_SITE_URL` to `.env.local` and generates `convex/_generated/`. That generated directory is not committed, and type checking, tests, and builds need it.

### 3. Configure environment variables

Copy the remaining variables into `.env.local` without overwriting the values Convex just wrote. If you have not started Convex yet, you can instead start with `cp .env.example .env.local`.

Convex functions read their own deployment environment, not the Next.js file:

```bash
pnpm exec convex env set BETTER_AUTH_SECRET "$(openssl rand -base64 32)"
pnpm exec convex env set SITE_URL http://localhost:3000
pnpm exec convex env set SERVICE_SECRET "$(openssl rand -hex 32)"
pnpm exec convex env set REVIEWER_EMAILS your-email@example.com
```

Put the same `SERVICE_SECRET` in `.env.local`, along with `SITE_URL=http://localhost:3000` and `INNGEST_DEV=1`. Add Firecrawl and OpenRouter keys to test real ingestion.

Without `RESEND_API_KEY`, local Convex logs verification codes instead of sending email. Do not share those logs.

### 4. Run the web app and Inngest

```bash
# Terminal 2
pnpm dev

# Terminal 3
pnpm inngest:dev
```

Open http://localhost:3000 and sign up. `pnpm dev:all` runs Next.js, Convex, and Inngest together with mprocs.

### Optional demo data

The existing internal seed function adds demo opportunities and a demo profile. Run it only on a development deployment:

```bash
pnpm exec convex run seed:seedDemoData '{}'
```

## Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Start the Next.js development server |
| `pnpm build` | Create a production build; needs `NEXT_PUBLIC_CONVEX_URL` |
| `pnpm start` | Serve the production build |
| `pnpm lint` | Run Biome lint, formatting, and import checks |
| `pnpm format` | Apply Biome formatting |
| `pnpm typecheck` | Run TypeScript without emitting files |
| `pnpm test` | Run Vitest unit tests and Convex tests once |
| `pnpm test:watch` | Run Vitest in watch mode |
| `pnpm test:e2e` | Run Playwright end-to-end tests |
| `pnpm convex:dev` | Run and sync the Convex development deployment |
| `pnpm convex:deploy` | Deploy Convex functions to production |
| `pnpm dev:all` | Run Next.js, Convex, and Inngest with mprocs |
| `pnpm inngest:dev` | Start the Inngest development server on port 8288 |
| `pnpm ngrok:dev` | Expose local port 3000 through ngrok |

## Testing

Unit tests are in `tests/unit/`. Convex tests, including ownership checks, are in `convex/*.test.ts` and use `convex-test`.

```bash
pnpm exec tsc --noEmit
pnpm exec tsc -p convex --noEmit
pnpm lint
pnpm test
pnpm build
```

### End-to-end tests

The onboarding test creates a fresh account in a local Convex deployment, verifies it, signs in, completes onboarding, and checks the 24-hour handoff and dashboard. It refuses non-local URLs. It skips when the required environment variables are missing.

1. Install the browser: `pnpm exec playwright install chromium`.
2. Start an **isolated local** Convex deployment without `RESEND_API_KEY`, keeping the SITE_URL consistent with the web app:

   ```bash
   CONVEX_AGENT_MODE=anonymous pnpm exec convex dev --tail-logs always 2>&1 | tee /tmp/opendoor-convex.log
   ```

3. Run the tests, using the ports shown by your local Convex deployment:

   ```bash
   E2E_BASE_URL=http://localhost:3000 \
   E2E_CONVEX_URL=http://127.0.0.1:3210 \
   E2E_CONVEX_LOG=/tmp/opendoor-convex.log \
   pnpm test:e2e
   ```

Playwright reuses a development server already running at `E2E_BASE_URL`, or starts one. Set `E2E_CHROMIUM_EXECUTABLE` to use an installed Chrome or Chromium instead.

The ingest → save → apply, Research Copilot, and reminders tests are skipped placeholders in `tests/e2e/pending-flows.spec.ts` until P4, P5, and P6 are available.

## Environment variables

Every name is documented in [.env.example](./.env.example). Never commit real values. Only public values may use the `NEXT_PUBLIC_` prefix.

| Variable | Set in | Purpose |
| --- | --- | --- |
| `SITE_URL` | Next.js, Convex | Public app URL for auth callbacks, trusted origins, and email links |
| `CONVEX_DEPLOYMENT` | Next.js / Convex CLI | Selects the Convex development deployment |
| `NEXT_PUBLIC_CONVEX_URL` | Next.js | Convex deployment URL for browser and server clients |
| `NEXT_PUBLIC_CONVEX_SITE_URL` | Next.js | Convex HTTP actions URL (`*.convex.site`) |
| `CONVEX_SITE_URL` | Convex (automatic), optionally Next.js | Convex HTTP actions URL; fallback for the server-side auth configuration |
| `CONVEX_HTTP_URL` | Next.js | Optional override for server-to-Convex service calls |
| `BETTER_AUTH_SECRET` | Convex | Secret used by Better Auth |
| `ARCJET_KEY` | Next.js | Arcjet key; required in production |
| `ARCJET_MODE` | Next.js | `LIVE` or `DRY_RUN`; defaults to `LIVE` in production and `DRY_RUN` otherwise |
| `ARCJET_ENV` | — | Retained in the example file; not read by current application code |
| `OPENROUTER_API_KEY` | Next.js | OpenRouter key for AI extraction |
| `OPENROUTER_EXTRACTION_MODELS`, `OPENROUTER_CHAT_MODELS` | Next.js | Optional comma-separated model overrides |
| `AI_ALLOW_PAID` | Next.js | Set to `true` to allow paid-model escalation for supported tasks; extraction remains free-only |
| `AI_GATEWAY_API_KEY` | — | Retained in the example file; not read by current application code |
| `FIRECRAWL_API_KEY` | Next.js | Firecrawl key |
| `RESEARCH_AGENT_ENABLED` | Next.js | Set to `true` to allow Firecrawl Agent mode |
| `WATCH_DRIVER` | — | Reserved for Opportunity Watch |
| `INNGEST_DEV` | Next.js | `1` to use the local Inngest development server |
| `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY` | Next.js | Inngest Cloud credentials |
| `RESEND_API_KEY`, `EMAIL_FROM` | Convex | Email delivery and sender address |
| `PHOTON_API_KEY` | — | Reserved for Photon notifications |
| `SUPERMEMORY_API_KEY` | — | Reserved for Supermemory |
| `SERVICE_SECRET` | Next.js, Convex | Shared secret for Convex HTTP service endpoints |
| `REVIEWER_EMAILS` | Convex | Comma-separated reviewer allowlist. If empty, any verified user can review; always set it in production |
| `NODE_ENV` | Runtime | Set automatically; controls production security headers and development behavior |
| `CI` | Runtime | Detects CI for Playwright |
| `E2E_BASE_URL`, `E2E_CONVEX_URL`, `E2E_CONVEX_LOG` | Test shell | Enable local end-to-end tests |
| `E2E_CHROMIUM_EXECUTABLE` | Test shell | Optional browser executable for end-to-end tests |

## Repository layout

```text
app/                  Next.js App Router pages and API routes
components/           Auth, onboarding, feature components, and UI
convex/               Convex schema, backend functions, and Convex tests
inngest/              Inngest client and durable functions
lib/                  Contracts, eligibility, research, AI, security, notifications
tests/unit/           Vitest unit tests
tests/e2e/            Playwright end-to-end tests
proxy.ts              Security headers and optimistic auth redirects
BUILD_PLAN.md         Full product and architecture plan
TODO.md               Phase checklist and progress log
CONTRIBUTING.md       Git, commit, and pull request workflow
hackathon.md          Build Break evidence log
```

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for branching, Conventional Commits, and the pull request checklist.

## Hackathon and partner integrations

OpenDoor is being built for Convex Build Break Week 3. Partner integrations are tracked in [hackathon.md](./hackathon.md) based on repository evidence.

Build Break partner stack: **Convex, Firecrawl, Photon, and Supermemory**. Only list integrations that have been demonstrated. Arcjet, Inngest, Resend, OpenRouter, and other tools are product infrastructure and are not claimed as Build Break partners.

## License

MIT — see [LICENSE](./LICENSE).
