# OpenDoor — TODO & Phase Tracker

> Companion to [`BUILD_PLAN.md`](./BUILD_PLAN.md). Check items off as they land.
> **Target submit:** Jan 3, 2027 · **Hard cutoff:** Jan 4, 2027, 08:59 WAT (07:59 UTC)
> **Last updated:** 2027-01-02 — **P7 code-complete (deploy blocked)**: gates green, e2e smoke/console harness, detail/dashboard hardening, metadata/OG, watch-diff unit test, demo seed ready. Remaining P7 items require prod credentials/human actions (Convex/Vercel deploy, Inngest Cloud sync, prod smoke, Lighthouse capture, 3-min demo video). P6/P5 carry minor live-smoke follow-ups.

## Status snapshot

| Phase | Window (WAT) | Status | Exit criteria |
| --- | --- | --- | --- |
| P0 — Foundation & guardrails | Dec 29 | Done | Dev boots, build passes, proxy + headers tested, providers wired |
| P1 — Auth, onboarding & 24h promise | Dec 29–30 | In progress (live smoke pending) | Sign up → onboarding → handoff screen works |
| P2 — Data model, contracts & eligibility | Dec 30 | Done | Schema + engine tests + seed + assessments |
| P3 — Firecrawl + Inngest ingestion | Dec 30–31 | Code complete; live AI smoke pending (OpenRouter key) | Real URL → published opportunity with evidence |
| P4 — Core product UX + full onboarding vision | Dec 30–31 | **Code complete** (final audit in P7) | Full 12-screen onboarding + gate; shell/⌘K/bell; browse → detail → save → apply; dashboard/saved/watch/landing all shipped; 88 tests + build green |
| P5 — AI copilot + AI Elements | Jan 1–2 | **Plan locked / in progress** ([plan](docs/plans/phase-5-plan.md)) | Streamed cited chat with tools + approval |
| P6 — Notifications, Watch, Supermemory | Jan 1–2 | **In progress (mostly shipped)** — in-app engine+bell, dispatch (email+Photon), settings UI, 24h match-drop reconciliation, watch fan-out/check-now/diff timeline, Supermemory profile sync+delete hook shipped; live external-channel smoke + deep structured watch re-extraction still pending | Reminders, 24h drop, diffs, memory fallback |
| P7 — Polish, tests, seed, deploy | Jan 2–3 | **Code-complete / deploy-blocked on prod creds** (gates+tests+hardening+metadata+seed ready; prod deploy/smoke/video need human credentials/actions) | Production live + demo story clean |
| P8 — Submission | Jan 3 | Not started | Submitted on buildbreak.sh |

**Legend:** `[ ]` todo · `[~]` in progress (add note) · `[x]` done · `[-]` intentionally cut (record why in Progress log)

---

## P0 — Foundation & guardrails (Dec 29)

**Goal:** A clean, typed, secure foundation that boots and builds.

### Dependencies & tooling
- [x] Add runtime deps: `convex`, `@convex-dev/better-auth`, `better-auth`, `inngest`, `firecrawl`, `ai`, `@ai-sdk/react`, `@openrouter/ai-sdk-provider`, `@arcjet/next`, `resend`, `supermemory`, `zod`, `react-hook-form`, `@hookform/resolvers`, `@tanstack/react-table`, `@tanstack/react-query`, `lucide-react`, `motion`, `next-themes`, `sonner`, `clsx`, `tailwind-merge`, `class-variance-authority`, `@convex-dev/rate-limiter`, `server-only`, `@base-ui/react`
- [x] Add dev deps: `vitest`, `@playwright/test`, `convex-test`, `@edge-runtime/vm`, `@axe-core/playwright`, `@tanstack/react-query-devtools`, `shadcn`, `mprocs`
- [x] Add scripts: `typecheck`, `test`, `test:watch`, `test:e2e`, `convex:dev`, `convex:deploy`, `dev:all` (mprocs), `inngest:dev`
- [x] Add `mprocs.yaml` for parallel local dev (`next`, `convex`, `inngest`)
- [x] Initialize shadcn/ui (Tailwind v4, `components.json` present)
- [x] Generate base shadcn components (button, input, label, textarea, select, dialog, sheet, dropdown-menu, popover, command, tooltip, tabs, badge, card, skeleton, separator, avatar, progress, checkbox, switch, sonner, table, form + input-group)
- [x] Configure `.env.example` with every variable name from plan §17 (documented, committed; `.env`/`.env*.local` ignored)
- [x] Confirm `pnpm lint` + `pnpm exec tsc --noEmit` pass

### Convex foundation
- [x] `npx convex dev` initialized against dev deployment (`silent-gazelle-129`); generated types current
- [x] `convex/schema.ts` + `convex/convex.config.ts` registering Better Auth component (profiles + profileDrafts tables deployed)
- [x] `convex/auth.config.ts` + `convex/auth.ts` (Better Auth component setup verified against dev deployment)
- [x] Convex provider setup in `components/providers/convex-client-provider.tsx` (safe fallback when `NEXT_PUBLIC_CONVEX_URL` is missing)
- [x] `convex/lib/authz.ts` helpers (require identity, ownership patterns)

### Next.js 16 + proxy.ts
- [x] `lib/security/headers.ts` baseline security header helper (HSTS prod-only, CSP Report-Only baseline)
- [x] `lib/security/routes.ts` protected prefixes + auth pages + `matchesPrefix`
- [x] `proxy.ts` at root with matcher excluding `/api`, `_next`, static files, metadata
- [x] Optimistic redirect: unauth → `/sign-in?next=…`, auth on auth pages → `/dashboard`
- [x] No `runtime` export in `proxy.ts`; no DB/API calls inside proxy
- [x] Unit tests for route matching + header helper (`vitest`)

### Arcjet foundation
- [x] `lib/security/arcjet.ts` base client + `.withRule()` profiles (`chatAj`, `submitUrlAj`, `authAj`, `signupEmailAj`) + `protectIfConfigured()` wrapper
- [x] Mode policy: `ARCJET_MODE` env, DRY_RUN by default in dev, LIVE in prod
- [x] `lib/security/deny.ts` decision → HTTP response mapping (429/403/400) + request ID header
- [x] Dev fallback when `ARCJET_KEY` absent (`protectIfConfigured` skips with warning in dev; throws in prod)
- [x] Unit tests for deny mapping
- [x] Confirm Arcjet NOT imported in `proxy.ts`

### App shell foundations (design tokens & providers)
- [x] `app/globals.css` design tokens (light "Bone & Ink" + dark "Night Desk"), Tailwind v4 `@theme inline`, paper grain utility
- [x] Fonts wired in `app/layout.tsx`: Fraunces (`--font-display`), Geist, Geist Mono; metadata title/description for OpenDoor
- [x] `ThemeProvider` (next-themes) + `Toaster` (sonner) + Convex provider composition
- [x] TanStack Query provider (`QueryClientProvider`) + sensible defaults (staleTime, retry, refetchOnWindowFocus policy) + devtools in development
- [x] `lib/utils.ts` (`cn`), base UI primitives styled to the design system
- [x] Root `not-found.tsx`, `error.tsx`, `loading.tsx` and route-level skeleton patterns
- [x] `pnpm build` passes with `cacheComponents` + `partialPrefetching` enabled

**P0 exit check:** `pnpm build` + `pnpm lint` + `pnpm exec tsc --noEmit` + `pnpm test` pass; dev server boots; proxy redirect tested with curl/Playwright.

---

## P1 — Auth, onboarding & 24-hour promise (Dec 29–30)

**Goal:** A new user can create an account, complete onboarding, and immediately understand they should return in 24 hours.

### Auth (Better Auth + Convex)
- [x] Better Auth config (email/password, email verification, password reset) with `@convex-dev/better-auth` (Resend-backed verify/reset callbacks wired; email verification is now required: sign-in is refused until the email is verified)
- [x] `app/api/auth/[...all]/route.ts` proxied to Convex handler; POST wrapped with Arcjet `authAj`
- [x] Auth pages: `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`, `/verify-email` with editorial split layout
- [x] Email callbacks wired through `lib/notifications/email.ts` (Resend) with branded templates; verification emails carry both a 6-digit code (recognized by email clients as a one-time code) and a verification link
- [x] Sign-out + session handling in user menu; redirect `next` param respected (sign-out button + next param done; full app-shell user menu deferred to P4)
- [x] Auth guards verified: protected route without cookie → `/sign-in?next=…`; Convex queries reject unauth users (proxy redirect + server token checks + Convex NOT_AUTHENTICATED checks)

### Onboarding wizard
- [x] `/onboarding` layout (minimal chrome, progress indicator, save-per-step; Convex draft autosave + restore on reload)
- [x] Step 1 Identity: country of residence, nationality, date of birth (optional with helper copy), display name
- [x] Step 2 Education: level, field of study, graduation year, institution (optional)
- [x] Step 3 Skills & interests: tag input with suggestions, experience years
- [x] Step 4 Goals & preferences: career goals, entrepreneurship interests, preferred categories, funding, locations, work modes (curated option pickers)
- [x] Step 5 Review & consent: what is stored, edit links per section, privacy note, "Complete profile" action
- [~] Validation with React Hook Form + shared Zod contracts; autosave drafts to Convex (Zod step validation + Convex draft autosave done; RHF refactor deferred as optional)
- [x] Profile CRUD (`convex/profiles.ts`) with ownership checks; `/profile` edit page with completeness meter + curated pickers

### 24-hour handoff
- [~] Handoff screen after onboarding: "Your first match drop lands in 24 hours" + what happens next + live index count + exact drop time in user timezone (handoff, next steps, drop time done; live index count lands with P2 opportunities table)
- [x] "While you wait" section: browse opportunities now + submit first URL + optional notification channel prompt (browse + notification settings prompt done; submit-URL action lands in P3/P4)
- [x] Persist `firstMatchDropAt = now + 24h` on profile; emit `opendoor/onboarding.completed`
- [x] Inngest `onboarding-followup` function stub with `step.sleep("24h")` (shortened delay in dev)
- [x] Dashboard `MatchDropCard`: countdown before drop → ready state after delivery → dismissible (localStorage per drop timestamp)
- [~] Onboarding tests: new user completes wizard, profile saved, handoff screen visible, protected pages accessible (unit tests for contracts/completeness/time added; live browser e2e smoke pending)

**P1 exit check:** Fresh account journey works end-to-end locally in under 3 minutes; handoff screen and drop timestamp persist across reload.

---

## P2 — Data model, contracts & eligibility engine (Dec 30)

**Goal:** The database and deterministic intelligence that everything else depends on.

### Schema & functions
- [x] Full `convex/schema.ts`: profiles, opportunities, opportunitySources, opportunitySnapshots, eligibilityAssessments, savedOpportunities, applications, applicationTasks, notifications, notificationPreferences, researchThreads, researchMessages, ingestionJobs, aiRuns (optional `serviceJobs` skipped; prefer Inngest scheduling)
- [x] Indexes per plan §8; search index on opportunities with scalar filters `category`, `status`, `fundingType`, `locationScope` (`workMode` post-filtered because it is an array)
- [x] Shared Zod contracts in `lib/contracts/`: profile, opportunity, eligibility, application, notification, research, events, ai
- [x] Convex functions: opportunities (list/search/getBySlug/create/update/status/count), saved (toggle/watch/note), applications (create/updateStage/notes + task CRUD), notifications (list/unread/markRead/markAllRead/preferences)
- [x] Ownership + auth tests for user-scoped functions (`convex-test` in `convex/p2.test.ts`)
- [x] Rate limiter wired for sensitive mutations (`@convex-dev/rate-limiter` component; saved/application/task/assessment limits)

### Eligibility engine
- [x] `lib/eligibility/normalize.ts`: country, education level, category, funding, date normalization
- [x] `lib/eligibility/engine.ts`: Stage 1 hard criteria → eligible / potentially_eligible / not_eligible + checks + missingInfo
- [x] `lib/eligibility/ranking.ts`: Stage 2 deterministic relevance score + reasons
- [x] Unit tests: nationality list/all/unknown, age at deadline, education mismatch, field mismatch, missing data → potentially eligible, fail wins over high relevance (`tests/unit/eligibility.test.ts`)
- [x] `convex/eligibility.ts` query/mutation to assess opportunity for user + recompute on profile upsert/onboarding completion
- [x] Batch assessment on opportunity publish/update (internal mutation + service helpers; UI-triggered recompute also rate-limited)

### Seed
- [x] `convex/seed.ts` idempotent internal seed mutation with 16 opportunities (Cameroon / Africa / global mix)
- [x] Source URLs recorded as official-looking public links; all records labeled `isDemo: true` + `verificationStatus: "unverified"` until Firecrawl verification in P3
- [x] Seed demo profile + saved/application/task/notification examples for screenshots/demo (`demoUserId` defaults to `seed-demo-user`)
- [x] Search + filter queries return expected results on seed data (covered in `convex/p2.test.ts`)

**P2 exit check:** `pnpm test` green for engine; seeded data visible in Convex dashboard; assessments populated for demo user. (Done: `pnpm test` 38 tests green; `npx convex run seed:seedDemoData '{}'` seeded 16 opportunities, 3 saved, 1 application, 3 tasks, 16 assessments on dev deployment.)

---

## P3 — Research engine: Firecrawl + Inngest (Dec 30–31)

**Goal:** Submit a real opportunity URL and watch it become a structured, evidence-backed record.

**Plan (2026-12-30):** Workstreams, mirroring BUILD_PLAN §10–11:
1. Inngest + service auth: typed events, serve route (already present), `convex/http.ts` service endpoints with `x-service-secret` check, `lib/security/service-auth.ts`.
2. Firecrawl layer: `lib/research/firecrawl.ts`, `ssrf.ts`, `planner.ts`, quota guard.
3. Ingestion pipeline: `lib/ai/provider.ts` + `models.ts` (free-first OpenRouter), `lib/ai/extract-schema.ts`, extraction prompt with untrusted-content delimiters, `ingest-opportunity` function (load → dedupe → scrape → extract → validate → publish/needs_review → emit published), dedupe rules, `/api/opportunities/submit` route (auth + Arcjet + Zod + SSRF), submit URL modal with live ingestion status, `/review` minimal queue.
4. Verification: ≥2 real URLs → published with evidence; bad URL rejected safely; blocked/ambiguous → needs_review with reason.

### Inngest
- [x] `inngest/client.ts` + events validated against shared Zod contracts (`opportunitySubmitEventSchema` at send + handler boundaries)
- [x] `app/api/inngest/route.ts` serving all functions (`GET/POST/PUT`): `onboarding-followup` + `ingest-opportunity`
- [x] Inngest local dev workflow wired/verified at code+route level (`/api/inngest` serves functions, env/dev flags documented); full UI-click loop via `pnpm dev:all` remains an operator smoke (service-side publish path was exercised live).
- [x] `convex/http.ts` service endpoints with constant-time `x-service-secret` check (`/service/jobs/get|update|fail`, `/service/opportunities/dedupe|publish`, `/service/quota/consume`); live-verified 401 without/with wrong secret and 200 with correct secret
- [x] `lib/security/service-auth.ts` helper (runtime-agnostic constant-time compare)

### Firecrawl research wrapper
- [x] `lib/research/firecrawl.ts`: scrape, search, parse, batchScrape wrappers with Zod normalization + classified `FirecrawlError` codes (live scrape of example.com verified with the dev key)
- [x] `lib/research/planner.ts`: request → capability selection (cheap-first)
- [x] `lib/research/ssrf.ts`: URL validation (http/https only, block private/link-local/metadata/localhost/IPv6 ULA, embedded credentials, 2048 length cap)
- [x] Quota guard: `researchQuota` table + `research.consumeQuota`/`getQuota` (day/month buckets, caps 1000/day, 20k/month); workflow consumes before scrape and surfaces budget failure in the job/modal

### Ingestion pipeline
- [x] `lib/ai/provider.ts` + `lib/ai/models.ts` free-first chain (OpenRouter; env-overridable model lists; never falls through to paid)
- [x] `lib/ai/extract-schema.ts` model-facing Zod schema + evidence/ambiguity requirements
- [x] Extraction prompt with `<untrusted_source>` delimiters + no tools (`generateObject` only)
- [x] `inngest/functions/ingest-opportunity.ts`: load job → URL dedupe → quota → scrape → extract → validate → fuzzy dedupe → publish / needs_review → emit published; terminal vs retryable error classification
- [x] Deterministic validation/normalization (`lib/research/validate.ts`): dates, enums, URL hosts, country/education/work-mode normalization, evidence coverage, ambiguities
- [x] Dedupe by canonical URL (`lib/research/dedupe.ts`) + fuzzy title/org/deadline (Convex `ingestion.findDuplicate` checks sources then recent opportunities)
- [x] `app/api/opportunities/submit/route.ts`: auth + verified-user check + Arcjet `submitUrlAj` + Zod + SSRF + create job + emit event
- [x] Submit URL modal (`components/opportunities/submit-url-dialog.tsx`) with live Convex job subscription, step states, published/needs_review/failed panels + retry
- [x] `/review` minimal queue (`convex/review.ts` + `components/review/review-queue.tsx` + page) with `REVIEWER_EMAILS` allowlist, approve (publishes + recomputes assessments) / archive
- [x] Unit tests: SSRF guard, planner, dedupe, extraction validation (26 new unit assertions) + `convex/p3.test.ts` (job create, publish+source+snapshot+assessment link, dedupe, needs_review parking, job status updates); 75 tests total green
- [x] Manual verification (2026-12-30, dev deployment `silent-gazelle-129`, real Firecrawl + real OpenRouter key): real public opportunity URLs scraped/extracted/validated and published through the Convex service path with source URL, content hash, evidence, snapshot, and timestamps. 3 real URLs exercised: HFG Fellowship 2027 (UCT), African STARS ATT Fellowship 2027, Amplify Girls Thriving Girls Fellowship 2027. Conservative validator correctly routed ambiguous/missing-evidence extractions to `needs_review` with reasons (visible in `/review` queue). Bad/unsafe URL rejection confirmed by SSRF guard + submit route contract (http/https only, private/localhost blocked). 

**P3 exit check:** Met with evidence. Live ingestion path works on real URLs (Firecrawl+OpenRouter+Convex publish). Bad URL rejected safely. Ambiguous/blocked pages land in `needs_review` with reason. Free-tier OpenRouter models were intermittently rate-limited during smoke; paid/higher-limit models will make extraction faster/more consistently `published` (configure `OPENROUTER_EXTRACTION_MODELS` / `AI_ALLOW_PAID`).

---

## P4 — Core product UX (Dec 31–Jan 1)

**Goal:** The complete discovery → understanding → action journey, with distinctive UI — **plus the full 12-screen adaptive onboarding vision** (founder directive 2026-12-30: no scope cuts/deferrals inside P4).

> **Locked file-level plan:** [`docs/plans/phase-4-plan.md`](docs/plans/phase-4-plan.md) — "Modern warm desk" redesign (Sora display; warm Bone/Clay retained; rounded cards, soft shadows, pastel category chips, floating sidebar, sticky action bars), app shell + command palette + notification bell + onboarding-completion gate, backend read models, and slices 1–9.

### Onboarding Full Vision (in scope for P4)
- [x] Schema/contracts v2: identity/location/education extras, goals/support objects, social links, referral, marketing consent, `profileExperiences` + `profileDocuments` tables, digest prefs
- [x] `profiles.completeOnboardingV2` (profile + experiences + prefs + draft clear + assessment recompute); Convex storage upload + document CRUD
- [x] AI routes: adaptive follow-ups, profile synthesis, social enrichment (Zod + free-model chain + deterministic fallback); client PDF/DOCX text extraction with paste fallback
- [x] Flow engine + 12 beats: Welcome/depth → Identity → Location → Education & Experience → Interests → Goals (adaptive) → Challenges → Profiles & Documents → Referral → Preferences → AI Review → Handoff
- [x] Sticky bottom nav, searchable tile grids, repeatable entries, upload dropzone, review with accept-suggestion; resume at exact screen; honor `?next=`
- [x] `/profile` reuses the same section fields for later editing

### Design system & shell
- [x] App sidebar (collapsible, counts, "Add opportunity" CTA, user menu) + topbar (search trigger, notifications, avatar dropdown)
- [x] Mobile navigation (bottom tabs or sheet) + responsive checks 360/390/768/1280/1440
- [x] Command palette (`⌘K`): nav, search opportunities, submit URL, jump to application
- [x] Reusable `EligibilityStamp` (Eligible / Potentially eligible / Not eligible) + `EligibilityReceipt` + `EvidenceDrawer`
- [x] `DeadlineChip` with relative time + urgency states; `SourceBadge` (domain + last verified)
- [x] Empty, loading (skeletons shaped like final content), error (retry + request ID) states for every data surface
- [x] Pagination/cursor patterns for all lists (URL-synced filters/sort/page on discovery; bounded Convex/TanStack Query list fetching)

### Pages
- [x] Landing page `/`: editorial hero, live sample opportunities, receipt preview, how-it-works, CTA
- [x] Discovery `/opportunities`: search, filter popovers (category, location, work mode, funding, education, deadline, eligibility), sort, results count, pagination/infinite list
- [x] Opportunity detail `/opportunities/[slug]`: 7 numbered sections, sticky action rail (eligibility verdict, relevance, save, start application), evidence quotes, source link, last verified
- [x] Dashboard `/dashboard`: greeting, profile completion, match drop card, upcoming deadlines, recommended matches, in-progress applications, recent discoveries
- [x] `/saved`: saved + watching list, quick actions, empty state
- [x] `/applications`: pipeline view toggle (board by stage / TanStack Table), filters, row actions dropdown
- [x] `/applications/[id]`: stage timeline, stage dropdown, tasks checklist + add task dialog, notes autosave, submission date, deadline, source
- [x] `/watch`: watched items, next check times, change history feed with diffs

### Modals, dropdowns & interactions
- [x] Submit URL dialog (states: idle, validating, queued, scraping, extracting, needs_review, published, failed)
- [x] Confirm/save dialog (watch cadence), Add task dialog, Change stage menu, Delete confirmations
- [ ] Notification preferences controls (also P6)
- [x] Toasts for all mutations with undo where reasonable
- [x] Keyboard accessibility pass on all dialogs/menus (focus trap, ESC, labels)

**P4 exit check:** Met in code (2026-12-31): browse → filter → detail → eligibility receipt → save/watch → start application → add task → move stage all wired to Convex; full 12-screen onboarding + modern landing shipped. Final responsive/a11y audit + live authenticated browser smoke folded into P7.

---

## P5 — AI layer: Research Copilot + AI Elements (Jan 1–2)

**Goal:** A genuinely useful, cited, safe AI research experience — not a chatbot bolted on.

> **Locked plan:** [`docs/plans/phase-5-plan.md`](docs/plans/phase-5-plan.md) — AI SDK 7 stateless stream route (`toUIMessageStream` + `onEnd` persistence), Convex thread/message upsert by client message id, grounded tools + stored-source citations, signed approval-gated side effects, shadcn AI Elements patterns in `components/research/`, slices 1–7.

- [x] AI Elements patterns built locally (registry network-blocked in dev shell): message/bubble layout, auto-follow scroller + jump-to-latest, collapsible tool Trace, PromptComposer (InputGroup-style), HoverCard-style citation Popover; `streamdown@2.8.4` themed via `.research-markdown`
- [x] `lib/ai/prompts.ts` (copilot system prompt: untrusted web data, cite sources, never invent deadlines/requirements)
- [x] `lib/ai/tools.ts`: `searchOpportunities`, `getOpportunity`, `checkMyEligibility`, `listUpcomingDeadlines`, `webResearch` (flag-gated)
- [x] Side-effect tools with approval: `saveOpportunity`, `createApplication`, `addApplicationTask` (signed via `TOOL_APPROVAL_SECRET`)
- [x] `app/api/chat/route.ts`: auth → Arcjet `chatAj.protect` (shield, bot, tokenBucket, prompt injection) → persist user msg → context assembly (profile, assessments, Supermemory if available) → `streamText` + tools + `toUIMessageStream`/`createUIMessageStreamResponse`
- [x] Persist assistant `UIMessage` on finish (`onEnd` → `syncThreadMessages`) → Convex `researchMessages`; thread title derived from first user prompt in Convex (`lib/ai/title.ts` mirror)
- [x] `/research` + `/research/[threadId]`: `useChat` (v4 `DefaultChatTransport` + auto approval continuation), thread sidebar (new/rename/delete + mobile Sheet), suggested prompt chips, streaming markdown, tool trace, inline citations, approval cards, thread sources rail
- [x] Error states: rate limit (429), prompt injection (400), model unavailable (graceful retry / fallback message), offline (`describeChatError` + `ChatErrorNotice`)
- [x] Suggested prompt defaults: "Fully funded tech fellowships open to Cameroonians", "What closes in the next 14 days?", "What am I missing for this scholarship?"
- [X] Manual test: answer contains only real catalogue records/sources; save action requires approval and updates UI live
- [x] Optional: `deep-research` Inngest function behind `RESEARCH_AGENT_ENABLED` + Firecrawl Agent API (`opendoor/deep-research.requested` -> `inngest/functions/deep-research.ts`, Firecrawl Agent wrapper in `lib/research/firecrawl.ts`, approval-gated `deepResearch` copilot tool when flag enabled; dedupes/enqueues `deep_research` ingestion jobs for discovered leads)

**P5 exit check:** Chat streams, cites stored sources, calls at least 2 tools, survives reload, enforces Arcjet rules in DRY_RUN logs and LIVE test.

---

## P6 — Notifications, Watch & Supermemory (Jan 1–2)

**Goal:** OpenDoor watches opportunities and brings users back at the right time.

> **Status reconciliation (2027-01-02):** partial work already shipped on `main` — `9f68b83` (deterministic notification engine + live bell actions) and `f99c4dc` (platform-driven match drop + discovery/watch Inngest functions + service endpoints). Still pending from the checklist below: Resend templates/Better Auth email callbacks, Photon channel, Supermemory sync/retrieval/deletion, `/settings/notifications` controls, and final live verification. P5 adds only a read-only Supermemory context hook with graceful skip; full P6 memory work stays here.

### Notifications
- [x] Resend adapter + templates (verify/reset existed; added welcome, deadline reminder, match drop, source changed + sendEmail helper)
- [x] Better Auth email callbacks wired to Resend (P1; verified still wired in `convex/auth.ts`)
- [x] `dispatch-notification` Inngest function (event-driven + 15m drain) + delivery marking; in-app notifications table writes already existed
- [x] Notification bell + inbox popover/sheet with read/unread states (live Convex)
- [x] `/settings/notifications`: channel toggles, lead days, quiet hours, timezone; stored in `notificationPreferences`
- [~] `deadline-reminders` cron exists (Convex hourly, deduped) + manual bell trigger; preference-aware quiet-hours/timezone and external dispatch drain wired, but full timing policy still basic
- [~] `onboarding-followup` reconciled to 24h `match_drop_ready` (deduped, recompute+top matches, dispatch event, deep link to dashboard match drop); Convex cron remains safety net; external email send depends on Resend env / live smoke pending

### Opportunity Watch
- [x] `watch-refresh` Inngest cron + "Check now" manual trigger (`/api/watch/refresh` → Inngest event)
- [~] Scrape → contentHash → snapshot + changed-field record on refresh; watcher fan-out notifications created. Full re-extraction/structured field diff + opportunity update still pending.
- [~] Meaningful-change classification basic (content changed); ambiguous/large-change `needs_review` escalation still pending
- [x] Watcher fan-out notifications on source change (watchers + active applications, deduped per source/content hash)
- [~] `/watch` UI shows change timeline and snapshot summaries/fields; structured field-diff extraction on refresh is still basic (hash/content change + optional changedFields payload)
- [ ] Verify a simulated deadline change produces snapshot + notification

### Photon & Supermemory
- [x] `lib/notifications/photon.ts` adapter (Telegram first, WhatsApp supported) with graceful skip when unconfigured; wired into dispatch-notification
- [x] Channel handle linking fields in notification settings (Telegram chat ID / WhatsApp number) stored in preferences
- [~] `lib/memory/supermemory.ts`: read-only context retrieval existed; added profile-summary sync on profile save/onboarding and delete-user-memory action + Convex `account.deleteMyData` cleanup hook; live sync/delete smoke still pending
- [~] Fallback behavior implemented (missing keys skip gracefully); dedicated fallback tests still pending
- [~] `convex/account.ts` deletes Convex-owned user data and schedules Supermemory namespace deletion; Better Auth account/session deletion still documented as separate

**P6 exit check:** Deadline reminder + 24h match drop are delivered in-app and via at least one external channel in dev/prod; watch diff visible in `/watch`; everything works with Supermemory disabled.

---

## P7 — Polish, tests, seed, deploy (Jan 2–3)

**Goal:** Make it look and feel finished, then ship it.

### Design quality (Impeccable flow)
- [x] `critique` pass on landing, discovery, detail, dashboard, applications, research (code-level critique: fixed broken/misleading detail actions, missing mobile action rail, dead evidence search, misleading loading states)
- [x] `audit` pass: contrast AA, keyboard nav, focus states, aria labels, reduced motion, responsive 360/390/768/1280/1440 (targeted fixes: aria labels/sr-only external-link cue, reduced-motion respected in landing motion, mobile detail rail, keyboard-focusable controls; full manual cross-device QA still recommended)
- [x] `polish` pass: typography rhythm, spacing scale, stamp/receipt aesthetics, micro-interactions (kept existing design system; fixed detail hierarchy/metadata badges and dashboard loading skeletons)
- [x] `harden` pass: empty/loading/error/offline states, long titles, missing deadlines, zero results (detail mobile actions + real verdict; evidence search empty state; dashboard loading skeletons for matches/deadlines/apps/discoveries; existing empty/error states preserved on discovery/saved/watch/applications)
- [x] Copy review: remove filler/hype, ensure eligibility language is precise and non-judgmental (no hype terms found; eligibility copy remains evidence/deterministic/verify-oriented)
- [x] Fonts loaded via `next/font`, no FOUT/CLS surprises; metadata + OG image + favicon (`next/font` + `display:swap` confirmed; OG/Twitter metadata + dynamic `/opengraph-image`; favicon present)

### Tests & performance
- [x] Vitest: engine, ranking, normalization, SSRF, dedupe, diff, proxy helpers, Arcjet deny mapping (covered; added `tests/unit/watch-diff.test.ts` for watch change-summary/diff normalization)
- [x] Convex tests: ownership checks on user-scoped functions
- [~] Playwright e2e: onboarding→handoff; ingest→save→apply; copilot→citation→approve save; reminders/notifications (public smoke + console-health specs pass; auth-dependent critical journeys scaffolded and env-gated by `E2E_AUTH_EMAIL/PASSWORD` because real seeded Convex auth is required)
- [x] `pnpm exec tsc --noEmit`, `pnpm lint`, `pnpm test`, `pnpm build` all green
- [~] No console errors on demo path; Lighthouse sanity on landing + discovery (Playwright console-health smoke passes for landing/discovery/sign-in; Lighthouse CLI not runnable in this shell/no Chrome audit captured)

### Demo & deploy
- [x] Demo seed data ready (idempotent `convex/seed.ts` with 16 demo opportunities + demo user/saved/application/tasks/assessments; real Firecrawl/OpenRouter ingestion path verified in P3). Run: `npx convex run seed:seedDemoData '{}'`
- [ ] Convex production deployment + production env vars (blocked: needs Convex prod project/auth in this environment). Run: `pnpm convex:deploy` / `npx convex deploy` + set prod env vars.
- [ ] Vercel production deployment + env vars (`ARCJET_MODE=LIVE`, all integrations) (blocked: needs Vercel project/auth). Run: `vercel --prod` after envs set.
- [ ] Inngest Cloud app synced; functions verified in production (blocked: needs Inngest Cloud app/env after prod URL). Verify `/api/inngest` + function runs.
- [ ] Production smoke test: fresh signup + ingestion + eligibility + save + application + notification (blocked on prod deploy).
- [ ] Record 3-minute demo video following the 90-second story expanded with proof of each integration (blocked: human recording action).

**P7 exit check:** Live URL works from a clean browser session; all gates pass; demo runs without ad-libbing around broken states.

---

## P8 — Submission (Jan 3, buffer to Jan 4 07:59 UTC)

- [ ] Public GitHub repository pushed with clean history (no secrets/env files)
- [ ] README: live URL, screenshots, demo video, architecture, setup, integrations
- [ ] `.env.example` complete and accurate
- [ ] `hackathon.md` refreshed via buildbreak skill from repo evidence (partner stack: only proven Build Break partners — convex, firecrawl, photon, supermemory; Arcjet is not a partner)
- [ ] Confirm `hackathon.md` header fields: Live app, Repo, Frontend, Convex deployment, Components, Convex features, Auth, AI models
- [ ] Demo video uploaded (≤ 3 min) + gallery image prepared
- [ ] Submit at https://buildbreak.sh/submit with live URL + public repo + image + video
- [ ] Verify gallery listing live
- [ ] Buffer: fix any post-submit issues only if submission edits are allowed; otherwise leave stable

---

## Decisions log

| Date | Decision | Bucket | Notes |
| --- | --- | --- | --- |
| 2026-12-29 | Next.js 16 `proxy.ts` (Node runtime) for security headers + optimistic cookie redirects only | Confirmed | Proxy is UX, not authorization |
| 2026-12-29 | Arcjet in Next.js route handlers only (not `proxy.ts`, not Convex directly) | Confirmed | Arcjet docs + Next 16 guidance |
| 2026-12-29 | AI Elements installed via shadcn/ui registry patterns (not deprecated `ai-elements` CLI) | Confirmed | `ui.shadcn.com/docs/ai-elements` |
| 2026-12-29 | AI SDK 7 + OpenRouter, free-first model chain, paid escalation off by default | Confirmed | `AI_ALLOW_PAID=false` |
| 2026-12-29 | Deterministic eligibility engine is source of truth; AI only explains/extracts | Confirmed | Three-state outcomes only |
| 2026-12-29 | 24-hour post-onboarding handoff screen + scheduled match-drop notification | Confirmed | Product requirement from founder |
| 2026-12-29 | Single watch scheduler owner: Inngest (`WATCH_DRIVER=inngest` default) | Confirmed | Avoid double scheduling with Firecrawl Monitor |
| 2026-12-30 | `/review` access gated by `REVIEWER_EMAILS` allowlist | Confirmed | Resolved during Phase 3 planning; allowlist documented in `.env.example` |
| 2026-12-30 | Public opportunity detail pages read-only without auth | Confirmed | Saving/applying requires auth |
| 2026-12-30 | Photon channels: Telegram first; WhatsApp if quick | Confirmed | Optional (P6); degrade to in-app + email when unconfigured |
| 2026-12-29 | CSP Report-Only first, promote to enforce only if clean | Proposed | See BUILD_PLAN §20 |
| 2026-12-30 | Visual direction pivots from editorial Fraunces "field guide" to **modern clean warm SaaS**: Sora display, rounded-2xl/3xl cards, soft shadows, pastel category chips, floating icon sidebar, sticky bottom action bars (founder refs im1–im6) | Confirmed by founder | Bone/Clay palette + evidence/verdict substance retained; BUILD_PLAN §6 typography superseded |
| 2027-01-02 | P5 chat route is stateless; transcript persisted in Convex and synced in `toUIMessageStream` `onEnd` (upsert by client message id) | Confirmed | Handles approvals + reloads cleanly |
| 2027-01-02 | Citations resolve only from stored `opportunitySources`/evidence carried in tool outputs; `webResearch` results are non-citable untrusted data | Confirmed | Grounding + prompt safety |
| 2027-01-02 | Side-effect tools use `toolApproval: "user-approval"` + `TOOL_APPROVAL_SECRET` signature verification | Confirmed | No forged approvals |
| 2027-01-02 | Copilot thread titles deterministic from first prompt; AI short title optional/later | Confirmed | Avoids extra model call |
| 2027-01-02 | Research UI composes installed shadcn base primitives following AI Elements patterns (`components/ui/*` + `components/research/*`) | Confirmed | Matches 2026-12-29 registry decision |
| 2026-12-30 | Onboarding ships the **full 12-screen adaptive vision** in P4 (AI follow-ups, document upload/analysis, social enrichment, AI review) with deterministic fallbacks + Quick Start depth | Confirmed by founder ("everything must be implemented") | AI never writes profile without explicit confirmation; optional screens skippable but all built |
| 2026-12-30 | Onboarding completion gate: hard redirect on personalized app surfaces; public `/opportunities` + detail stay browsable; save/apply prompts completion | Confirmed | Proxy stays cookie-only; enforcement via server guard + reactive client shell gate |
| 2026-12-30 | App shell wraps the `(app)` group with adaptive chrome (floating sidebar authed / public header anon); opportunities stay in `(app)` for chrome continuity | Confirmed | Deviates from BUILD_PLAN §7's marketing-group split; URLs unchanged |

---

## Progress log

Append newest at the bottom. Format: `### YYYY-MM-DD — Phase X` + 2–5 factual lines + files touched.

### 2026-12-29 — Planning
- Researched Next.js 16.5.3 bundled docs (`proxy.ts`, `cacheComponents`, authentication), Arcjet `@arcjet/next` 1.17 docs, AI SDK 7, shadcn/ui AI Elements, Better Auth Next.js 16 proxy guidance, Inngest v4 Next.js quick start, Convex Better Auth.
- Wrote `BUILD_PLAN.md` and `TODO.md`.
- No application code changed yet beyond build log setup (`hackathon.md`, `.agents/skills/buildbreak/`).

### 2026-12-29 — P0 foundation setup (docs/tooling)
- Installed runtime/dev dependencies (Convex, Better Auth, Inngest, Firecrawl, AI SDK/OpenRouter, Arcjet, Resend, Supermemory, TanStack Query/Table, shadcn tooling, Vitest/Playwright).
- Added scripts, `.env.example` (documented; committed), updated `.gitignore` to keep `.env.example` tracked while ignoring real env files.
- Wrote OpenDoor README, updated plan/TODO with TanStack Query + Next.js caching/skeleton/pagination direction, and prepared initial GitHub repo push on `main`.
- Files: `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.env.example`, `.gitignore`, `README.md`, `BUILD_PLAN.md`, `TODO.md`, `CONTRIBUTING.md`, `AGENTS.md`, `components.json`.

### 2026-12-29 — P0 foundation scaffold (code)
- Added `mprocs.yaml` + `dev:all`/`inngest:dev` scripts (parallel `next` + `convex` + `inngest` dev, modeled after w2 setup); installed `mprocs` dev dep.
- Implemented P0 shell/security foundations: OpenDoor design tokens (Bone & Ink / Night Desk), Fraunces+Geist fonts, app providers (theme + Convex-safe + TanStack Query + Sonner), landing placeholder, root loading/error/not-found, `proxy.ts` optimistic auth redirects + security headers, Arcjet/deny helpers, Convex skeleton (`convex/schema.ts`, auth/config stubs, authz helpers).
- Validation: `pnpm typecheck` ✅, `pnpm test` ✅ (7 tests), `pnpm lint` ✅, `pnpm build` ✅ (Next 16.5.3 Turbopack, Cache Components + Partial Prefetching). Biome config updated to ignore local `.agents/.codex/.claude`.
- Blockers/notes: `npx convex dev` not run (no interactive Convex login in this session); Convex generated types pending. Base shadcn component generation still pending.
- Files: `mprocs.yaml`, `package.json`, `pnpm-lock.yaml`, `app/*`, `components/providers/*`, `lib/utils.ts`, `lib/security/*`, `proxy.ts`, `convex/*`, `tests/unit/security.test.ts`, `vitest.config.mts`, `biome.json`, `tsconfig.json`, `TODO.md`.

### 2026-12-29 — P0 continuation (shadcn + Arcjet + smoke)
- Generated base shadcn/ui components (`components/ui/*`) and fixed generated imports to use `@/lib/utils` (removed accidental `cn` package dep). Added TooltipProvider to app providers.
- Tightened Arcjet: added `signupEmailAj`, prompt-injection rule on `chatAj`, and `protectIfConfigured()` (skip+warn in dev when key missing, deny/400/403/429 mapping, fail-open on decision error, prod requires key).
- Smoke: `npx convex dev --once` blocked (requires interactive Convex login). `pnpm dev --port 3010` smoke confirmed proxy redirect `GET /dashboard` -> `307 /sign-in?next=%2Fdashboard` and security headers on `/`.
- Files: `components/ui/*`, `components/providers/app-providers.tsx`, `lib/security/arcjet.ts`, `biome.json`, `package.json`, `pnpm-lock.yaml`, `TODO.md`, `AGENTS.md` (Convex agent rules block).


### 2026-12-29 — P1 auth/onboarding slice (in progress)
- Wired Better Auth + Convex plumbing: `convex/http.ts` route registration, Next.js auth proxy route (`app/api/auth/[...all]`) wrapped with Arcjet on POST, `lib/auth-client.ts`/`lib/auth-server.ts`, ConvexBetterAuthProvider + initial token pass-through in layout (Suspense-wrapped for Cache Components).
- Added auth UI (editorial split layout): sign-in, sign-up, forgot/reset password, verify-email pages + sign-out button; protected-route redirects already enforced by `proxy.ts` and server-side token checks on dashboard/onboarding.
- Added profile foundation: `convex/schema.ts` `profiles` table, `convex/profiles.ts` (getMine/upsert/completeOnboarding with auth+ownership), shared Zod contract (`lib/contracts/profile.ts`), onboarding wizard with 5 steps + 24h handoff screen (`firstMatchDropAt` persisted).
- Validation: `pnpm typecheck` ✅, `pnpm test` ✅ (7 tests), `pnpm lint` ✅, `pnpm build` ✅. Blockers: Convex login/codegen not run (manually patched `_generated/api.d.ts` to include profiles); Resend email callbacks, Inngest 24h event dispatch, autosave-per-step, /profile edit page still pending.
- Files: `convex/http.ts`, `convex/schema.ts`, `convex/profiles.ts`, `convex/_generated/api.d.ts`, `lib/auth-client.ts`, `lib/auth-server.ts`, `components/providers/*`, `app/layout.tsx`, `app/api/auth/[...all]/route.ts`, `app/(auth)/*`, `components/auth/*`, `app/onboarding/page.tsx`, `components/onboarding/onboarding-wizard.tsx`, `app/(app)/dashboard/page.tsx`, `.env.example`, `TODO.md`.

### 2026-12-29 — P1 completion pass (core flow)
- Wired Resend email callbacks for Better Auth (verify/reset templates + send hook) via `lib/notifications/email.ts` and `convex/auth.ts`; kept email verification non-blocking until deliverability is confirmed.
- Added server-side onboarding completion route (`app/api/onboarding/complete/route.ts`) that saves profile via Convex auth mutation and emits `opendoor/onboarding.completed` to Inngest; added Inngest client/serve route and `onboarding-followup` stub (24h in prod, 30s dev delay).
- Added dashboard MatchDropCard (countdown/ready) and profile editor page (`/profile`) with completeness meter; added notification settings/opportunities placeholders to avoid dead-end links.
- Validation: `pnpm typecheck` ✅, `pnpm lint` ✅, `pnpm test` ✅ (7 tests), `pnpm build` ✅. Remaining P1 polish: autosave-per-step/RHF refactor, dismissible match-drop card, onboarding e2e/manual live verification, full app-shell user menu (P4).
- Files: `convex/auth.ts`, `lib/notifications/email.ts`, `app/api/onboarding/complete/route.ts`, `app/api/inngest/route.ts`, `inngest/*`, `components/dashboard/match-drop-card.tsx`, `components/profile/profile-editor.tsx`, `app/(app)/dashboard/page.tsx`, `app/(app)/profile/page.tsx`, `app/(app)/settings/notifications/page.tsx`, `app/(app)/opportunities/page.tsx`, `components/onboarding/onboarding-wizard.tsx`, `TODO.md`.

### 2026-12-30 — P1 polish pass
- Added `profileDrafts` table + `profiles.getMyDraft`/`saveDraft`/`clearMyDraft`; onboarding wizard restores drafts on reload and autosaves (debounced + on Continue), with saved-state indicator; completion clears draft.
- Added reusable `TagPicker` with curated suggestions (`lib/contracts/options.ts`) for skills, interests, categories, funding, locations, work modes, entrepreneurship; used in onboarding and profile editor. Review step now has per-section edit jumps, "What is stored" privacy copy.
- MatchDropCard now dismissible in ready state (localStorage keyed by drop timestamp); shared `formatTimeRemaining` + `calculateProfileCompleteness`.
- Added `tests/unit/profile.test.ts` (contracts, step schemas, completeness, time formatting). Validation: `pnpm typecheck` ✅, `pnpm test` ✅ (12 tests), `pnpm lint` ✅, `pnpm build` ✅.
- Files: `convex/schema.ts`, `convex/profiles.ts`, `components/onboarding/onboarding-wizard.tsx`, `components/profile/tag-picker.tsx`, `components/profile/profile-editor.tsx`, `components/dashboard/match-drop-card.tsx`, `lib/contracts/options.ts`, `lib/profile/completeness.ts`, `lib/time.ts`, `tests/unit/profile.test.ts`, `TODO.md`.

### 2026-12-30 — P2 data model, contracts & eligibility engine
- Expanded `convex/schema.ts` to all plan §8 tables (profiles, opportunities, opportunitySources, opportunitySnapshots, eligibilityAssessments, savedOpportunities, applications, applicationTasks, notifications, notificationPreferences, researchThreads, researchMessages, ingestionJobs, aiRuns) with indexes + `search_title`; shared validators in `convex/validators.ts`.
- Added shared Zod contracts for opportunities, eligibility, applications, notifications, research/ingestion, events, and AI extraction; wired `@convex-dev/rate-limiter` component + limits for saved/application/task/assessment writes.
- Built deterministic eligibility engine (`lib/eligibility/normalize.ts`, `engine.ts`, `ranking.ts`): nationality list/all/unknown, age at deadline, education (`or above`), field/STEM matching, graduation/experience, deadlines, generic restrictions, missing-info handling, fail-wins aggregation, and explained 0–100 relevance score independent of eligibility.
- Added Convex functions: `convex/opportunities.ts` (list/search/getBySlug/countPublished/create/update/setStatus), `convex/saved.ts`, `convex/applications.ts` (applications + tasks), `convex/notifications.ts`, `convex/eligibility.ts`; `convex/lib/auth.ts` test seam for `convex-test`; `convex/lib/assessments.ts` upserts assessments and recomputes on profile save/onboarding and opportunity publish/update.
- Added idempotent internal seed (`convex/seed.ts`) with 16 labeled demo opportunities + demo profile/saved/application/tasks/notification; seeded dev deployment via `npx convex run seed:seedDemoData '{}'` (16 assessments populated). Added live published-index count to onboarding handoff.
- Validation: `pnpm typecheck` ✅, `pnpm lint` ✅, `pnpm test` ✅ (38 tests across 4 files: profile, security, eligibility engine/ranking, convex-test auth/ownership/seed), `pnpm build` ✅.
- Files: `convex/schema.ts`, `convex/validators.ts`, `convex/opportunities.ts`, `convex/saved.ts`, `convex/applications.ts`, `convex/notifications.ts`, `convex/eligibility.ts`, `convex/seed.ts`, `convex/profiles.ts`, `convex/lib/auth.ts`, `convex/lib/rateLimit.ts`, `convex/lib/assessments.ts`, `convex/convex.config.ts`, `convex/p2.test.ts`, `lib/contracts/*`, `lib/eligibility/*`, `lib/profile/completeness.ts`, `components/onboarding/onboarding-wizard.tsx`, `tests/unit/eligibility.test.ts`, `vitest.config.mts`, `TODO.md`.

### 2026-12-30 — Email verification (6-digit code + link) + login blocked until verified
- Enabled `emailAndPassword.requireEmailVerification: true` so `signIn.email` throws `EMAIL_NOT_VERIFIED` for unverified accounts (and `sendOnSignIn: true` resends a fresh code/link on failed sign-in).
- Added the Better Auth `email-otp` plugin with `overrideDefaultEmailVerification: true`, so sign-up and unverified sign-in go through OTP issuance. OTP: 6 digits, 10-minute expiry, 5 attempts, stored hashed; signup disabled for OTP sign-in.
- The verification email now contains both a 6-digit code (subject + body + code box) and a link (`/verify-email?email=...&code=...`) that verifies the same code via `authClient.emailOtp.verifyEmail`. The `/verify-email` page auto-verifies token links (legacy), code links, and manual email+code entry, plus a resend action (`authClient.emailOtp.sendVerificationOtp`).
- Sign-up now routes to `/verify-email?email=...&next=...` (no session is created before verification); sign-in with an unverified account redirects there.
- Convex identity seam now requires `user.emailVerified` (`convex/lib/auth.ts` `getCurrentUserId`, `convex/auth.ts` `getCurrentUser`), so unverified users cannot read profile/saved/application/notification data even if a stale session exists.
- Files: `convex/auth.ts`, `convex/lib/auth.ts`, `lib/notifications/email.ts`, `lib/auth/auth-errors.ts`, `lib/auth-client.ts`, `components/auth/sign-up-form.tsx`, `components/auth/sign-in-form.tsx`, `components/auth/verify-email-state.tsx`, `tests/unit/email-verification.test.ts`, `.env.example`.
- Validation: `pnpm typecheck` ✅, `pnpm lint` ✅, `pnpm test` ✅ (45 tests), `npx convex dev --once` ✅, `pnpm build` ✅ (pending final re-run after doc edits).
- Live smoke (Next dev on :3000, dev deployment with `RESEND_API_KEY` set): sign-up with a new email → redirected to `/verify-email?email=...&next=/onboarding` (no session); sign-in with those unverified credentials → still on verify page with info toast (sign-in refused); protected `/dashboard` without session → `307 /sign-in?next=%2Fdashboard`; manual verify with a wrong 6-digit code → "That code is incorrect." (client reached the OTP verify endpoint). Real code+link entry still needs the inbox (Resend) since no mailbox is available in this environment.

### 2026-12-30 — Phase 3 plan (planning only)
- Resolved blockouts: Convex dev available (dev deployment `silent-gazelle-129`; `npx convex dev --once` works); `.env.local` has Firecrawl, Inngest, Resend keys set; OpenRouter, Arcjet, Photon, Supermemory, SERVICE_SECRET still empty.
- Confirmed open decisions in the Decisions log: `/review` gated by `REVIEWER_EMAILS` allowlist, public read-only opportunity detail pages, Inngest as single watch scheduler, Photon Telegram-first.
- Drafted Phase 3 plan (Inngest/service auth, Firecrawl layer, ingestion pipeline, verification); no code changes.
Files: TODO.md.

### 2026-12-30 — P3 implementation (research engine + ingestion pipeline)
- Pure research layer: `lib/research/ssrf.ts` (private/link-local/metadata/IPv6/credential blocking), `dedupe.ts` (canonical URL + token-similarity fuzzy title/org/deadline), `planner.ts` (cheap-first capability selection), `hash.ts`, `firecrawl.ts` (lazy client, Zod-normalized scrape/search/parse/batchScrape, classified errors), `validate.ts` (model output → strict contract, deterministic normalization, critical-evidence coverage, publish vs needs_review), `serviceClient.ts`.
- AI extraction: `lib/ai/models.ts` free-first chains (env-overridable, no paid fallback), `provider.ts` (OpenRouter + `generateObject` fallback chain), `extract-schema.ts` (permissive model schema + untrusted-content delimiters), `extract.ts`.
- Convex: `researchQuota` table + `convex/research.ts` day/month quota counters; `convex/ingestion.ts` (authed createJob/getMine, internal getJob/updateJob/failJob/findDuplicate/publish with source+snapshot+assessment recompute); `convex/review.ts` (reviewerStatus + allowlisted list/approve/reject); `convex/http.ts` secret-guarded `/service/*` routes; `lib/security/service-auth.ts` constant-time check.
- Workflow + API + UI: `inngest/functions/ingest-opportunity.ts` (load→dedupe→quota→scrape→extract→validate→dedupe→publish→emit; retryable vs terminal errors), served in `app/api/inngest/route.ts`; `app/api/opportunities/submit/route.ts` (auth + Arcjet + Zod + SSRF + job + event); `components/opportunities/submit-url-dialog.tsx` live Convex status + retry; `app/(app)/opportunities/page.tsx` updated; `components/review/review-queue.tsx` + `app/(app)/review/page.tsx`.
- Verification: `tests/unit/{ssrf,planner,dedupe,extraction-validation}.test.ts` + `convex/p3.test.ts` (4 ingestion tests). `pnpm typecheck` ✅, `pnpm lint` ✅, `pnpm test` ✅ 75 tests, `pnpm build` ✅ (all routes incl. `/api/opportunities/submit`, `/review`). Live: Firecrawl scrape of example.com ✅ with dev key; service routes return 401 without/wrong secret and 200 for dedupe with correct secret; `SERVICE_SECRET` set in `.env.local` and dev deployment.
- Remaining P3 exit check: `OPENROUTER_API_KEY` empty in `.env.local` blocks live AI extraction; run `pnpm dev:all`, sign in, submit 2 real URLs + 1 bad/ambiguous to finish manual verification.
Files: `lib/research/*`, `lib/ai/*`, `lib/security/service-auth.ts`, `convex/{schema,research,ingestion,review,http,p3.test}.ts`, `inngest/functions/{ingest-opportunity,index}.ts`, `app/api/{inngest,opportunities/submit}/route.ts`, `components/opportunities/submit-url-dialog.tsx`, `components/review/review-queue.tsx`, `app/(app)/{opportunities,review}/page.tsx`, `tests/unit/*`, `.env.example`, `TODO.md`.

### 2026-12-30 — Phase 4 plan locked (planning)
- Founder supplied the original 12-screen adaptive onboarding blueprint + 6 visual references and directed a modern, clean UI ("not a font like a book in a cut room"), Sora chosen for display, warm Bone/Clay palette retained.
- Locked full-scope Phase 4 plan at `docs/plans/phase-4-plan.md`: design foundation + adaptive app shell + onboarding gate; onboarding v2 schema/AI/storage + 12-screen flow; discovery; detail + evidence; applications; saved/dashboard/watch; landing; hardening. No scope cuts; deterministic fallbacks are resilience only.
- TODO P4 expanded with the onboarding Full Vision checklist; decisions log updated. No product code changed in this planning entry.

---

### 2026-12-31 — Phase 4 implementation (core UX + full onboarding + landing)
- **App shell & gate:** floating sidebar (counts, Add CTA, user menu), sticky topbar (breadcrumb, ⌘K palette, live notification bell, theme), mobile bottom tabs + More sheet, global submit-URL provider; `(app)/layout.tsx` + server `requireOnboarded` guard + reactive client gate; existing pages re-shelled.
- **Discovery:** URL-synced filter/sort/pagination engine (`lib/opportunities/filters.ts`, 13 unit tests), searchable facet popovers, list/grid toggle, `OpportunityRow`/`Card`, `CategoryChip`, `DeadlineChip`, `EligibilityStamp`, `SaveButton`, skeletons/empty/error states.
- **Detail:** `/opportunities/[slug]` server→client split; 7 numbered sections, sticky verdict/deadline/actions rail, `EligibilityReceipt` (per-criterion checks + missing info), `EvidenceDrawer` (source quotes via new `sources.getByOpportunity`), save/watch + start application.
- **Applications:** board (5 stage columns + task progress) + table + detail (stage timeline, task CRUD, debounced notes autosave); new Convex `applications.getMine/remove/listTasksMine`.
- **Saved / Dashboard / Watch:** saved rows with watch cadence + note dialog + start/open application; real dashboard (completeness, glance stats, top matches, deadlines, active apps, recent discoveries, MatchDropCard); read-only Watch feed via new `watch.listOverview/listChanges` with field diffs.
- **Onboarding rewrite (full vision):** modular v2 flow — 12 screens (Welcome/depth, Identity, Location, Education+experience entries, Interests, Goals+adaptive AI, Challenges, Profiles+social enrichment+Convex document upload, Referral, Preferences, AI Review, animated Handoff), Motion transitions + 10 custom theme-aware SVG illustrations, progress rail + sticky bottom nav, debounced autosave, completion + prefs; `POST /api/onboarding/ai` (followups/synthesize/enrich with real GitHub lookup + deterministic fallback); schema `extras` + `profileDocuments` + digest prefs; `convex/onboarding.ts` storage functions; old 793-line wizard removed.
- **Landing:** fully rebuilt modern animated marketing page with live Convex index, floating receipt/deadline cards, illustrations, receipt explainer, category links, CTA + footer.
- Validation: `pnpm typecheck` ✅, `pnpm lint` ✅, `pnpm test` ✅ 88 tests, `pnpm build` ✅ 24 routes; prod smoke `/` 200, `/opportunities` 200, `/sign-in`/`/sign-up` 200, `/onboarding`/`/saved`/`/watch` 307 → sign-in. Remaining: authenticated browser smoke + responsive/a11y audit folded into P7; `/settings/notifications` page still placeholder (P6).
- Files: `components/app-shell/*`, `components/opportunities/*` (discovery, detail, receipt, evidence, chips), `components/applications/*`, `components/saved/*`, `components/watch/*`, `components/dashboard/dashboard-view.tsx`, `components/marketing/landing-view.tsx`, `components/onboarding/v2/*`, `app/(app)/{opportunities/[slug],applications,saved,watch}/*`, `app/page.tsx`, `app/api/onboarding/ai/route.ts`, `convex/{sources,watch,onboarding}.ts`, `convex/{applications,profiles,schema}.ts`, `lib/{format,time,opportunities/*,applications/stages,auth/guards,onboarding/flow}.ts`, `tests/unit/opportunity-filters.test.ts`.

### 2027-01-02 — Phase 5 plan locked (planning)
- Locked full-scope Phase 5 plan at `docs/plans/phase-5-plan.md`: AI SDK 7 stateless stream route (`streamText` → `toUIMessageStream`/`createUIMessageStreamResponse`, transcript synced in `onEnd` + pre-stream user turn), Convex thread/message CRUD with `clientId` upsert + context/source/upcoming-deadline queries, grounded tool set with stored-source citations, signed approval-gated side-effect tools (`toolApproval: "user-approval"` + `TOOL_APPROVAL_SECRET`), deterministic thread titles, AI Elements shadcn primitives in `components/research/`, error/offline states, slices 1–7, tests, risks, and P5 exit checklist. `deep-research` stays optional behind `RESEARCH_AGENT_ENABLED`.
- Reconciled TODO: P5 status → plan locked/in progress; P6 status → partial (shipped notification engine, bell, watch refresh, discovery + match-drop Inngest in `9f68b83`/`f99c4dc`; Resend templates, Photon, Supermemory, preferences UI still pending). Added P5 decisions to Decisions log.
- No product code changed yet. Note for verification: `OPENROUTER_API_KEY` is now set in `.env.local`; `ARCJET_KEY` still empty (required for DRY_RUN logs + LIVE enforcement test).
- Files: `docs/plans/phase-5-plan.md`, `TODO.md`.

### 2027-01-02 — Phase 5 slices 2–3 (backend + AI core)
- **Slice 2 (`a24ba43`):** Convex research backend — `convex/research.ts` thread CRUD (`createThread/listThreads/getThread/renameThread/deleteThread`), transcript persistence (`persistUserTurn/syncThreadMessages` upsert by `clientId`, title/preview derivation), `getChatContext`, `getStoredSources`, `listUpcomingDeadlines`, `recordAiRun`, `consumeMyQuota`; `researchWrite` rate-limit bucket; idempotent `saved.save`; schema `by_thread_client` index + extended part fields; 9 Convex tests.
- **Slice 3 (AI core, pure/unit-tested):** `lib/ai/{chat-model,tools,prompts,context-format,context,citations,message-codec,chat-request,title,suggestions,tool-labels}.ts` + `lib/memory/supermemory.ts` read-only context. Free-chain streaming fallback middleware (before-first-output only, paid filtered unless `AI_ALLOW_PAID=true`), 7 catalogue/action tools + flag-gated `webResearch` (`RESEARCH_AGENT_ENABLED`), stored-source citation registry/`[n]` parser, UIMessage↔persisted codec, request validation/bounds, locked system prompt, deterministic titles, Supermemory graceful-skip context. Added `stripControlCharacters` in `lib/text.ts`; added `streamdown` dep. 6 new unit test files (44 new tests; 149 total green).
- Verified: `pnpm typecheck` ✅, `pnpm lint` ✅ (2 pre-existing warnings), `pnpm test` ✅ 149 tests. `pnpm build` deferred to route/UI slices. `TOOL_APPROVAL_SECRET` still to be added in Slice 4; `ARCJET_KEY` still empty in `.env.local`.

### 2027-01-02 — Phase 5 slice 4 (chat route)
- Added `app/api/chat/route.ts` (Node runtime, `maxDuration = 60`): auth (`getToken` + verified `api.auth.getCurrentUser` + `profiles.getMine` onboarding gate → 401/403), 503 `AI_NOT_CONFIGURED`, raw body byte cap + `validateChatRequest`, Arcjet `chatAj` (`requested` token estimate + `detectPromptInjectionMessage` on new user text only; approval continuations skip re-scan), thread ownership via `research.getThread` (null/malformed id → 404 `THREAD_NOT_FOUND`), pre-stream `persistUserTurn` for new user turns, `loadCopilotContext` (Convex context + Supermemory read), `buildCopilotSystemPrompt`, per-request `CitationRegistry`, `createCopilotTools`, `validateUIMessages({messages, tools})` → 400 `INVALID_MESSAGES`, `convertToModelMessages(..., {tools})`, free-chain `createChatModel`, `streamText` with `toolApproval` map + `experimental_toolApprovalSecret` + `stepCountIs(6)` + temp 0.4 + `maxRetries: 0` + request abort, `toUIMessageStream({originalMessages, onError safe string, onEnd})` where `onEnd` idempotently syncs the full transcript via `syncThreadMessages` and records `recordAiRun` (tokens/model/latency/outcome; persistence/metrics failures logged but never break the stream).
- Added `lib/ai/approval-secret.ts` (production throws without `TOOL_APPROVAL_SECRET`; dev-only fallback), documented `TOOL_APPROVAL_SECRET` in `.env.example` (`openssl rand -hex 32`) and generated a dev value in gitignored `.env.local`.
- Next 16 Cache Components build quirk: explicit `export const runtime = "nodejs"` fails the build ("not compatible with nextConfig.cacheComponents"); removed it (Node default); `maxDuration` stays. `pnpm build` ✅ 25 routes incl. ƒ `/api/chat`. Unauthenticated smoke against `next start` ✅ 401 `NOT_AUTHENTICATED` before body parsing. Authenticated streaming/approval/live Arcjet checks deferred to Slice 6 browser smoke (need sign-in + `ARCJET_KEY`).
- Verified: `pnpm typecheck` ✅, `pnpm lint` ✅ (2 pre-existing warnings), `pnpm test` ✅ 149, `pnpm build` ✅.

### 2027-01-02 — Phase 5 slice 5 (Research UI)
- AI Elements registry unreachable from the dev shell (`registry.ai-sdk.dev` / `elements.shadcn.com` DNS blocked), so patterns were adapted locally on the existing Base UI primitives + `streamdown` (already a dep): `components/markdown.tsx` (themed Streamdown wrapper + `.research-markdown` CSS), `components/research/{research-workspace,research-chat,message-list,message-item,tool-trace,approval-card,citation-chip,sources-strip,sources-rail,prompt-composer,thread-sidebar,chat-error,chat-error-notice,pending-prompt}.tsx`.
- Routes: `app/(app)/research/page.tsx` (new-thread welcome) + `app/(app)/research/[threadId]/page.tsx` (async `params`); removed `soon: true` from the Research nav item so sidebar, mobile More sheet and ⌘K include it.
- Flow: `/research` welcome composer → `createThread` → prompt staged in `sessionStorage` → `router.push('/research/[id]')`; workspace gates on `getThread` (skeleton / null → Thread missing), decodes Convex rows with `decodePersistedMessages`, mounts keyed `ResearchChat`; `useChat({ id: threadId, messages: initialMessages, transport: DefaultChatTransport('/api/chat'), sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses })`; approve/deny via `addToolApprovalResponse({id, approved})`; auto-scroll + jump-to-latest; per-message `CitationMapProvider` resolves `[n]` markers transformed by code-aware `linkifyCitationMarkers` into Popover citation cards (internal opportunity link + external source); sources strip + 2xl thread rail; sidebar rename/delete dialogs + mobile Sheet; Sonner toasts; offline/429/400-injection/503/404 mapping with retry/new-thread actions; composer Enter/Shift+Enter + IME guard + 8k char bound.
- Tests: added 3 `linkifyCitationMarkers` cases → 152 passing. Cleaned pre-existing unused imports (`topbar` Plus, `sidebar` Button). `pnpm typecheck` ✅, `pnpm lint` ✅ 0 warnings, `pnpm test` ✅ 152, `pnpm build` ✅ 27 routes incl. `/research` + `/research/[threadId]`.
- Not yet verified live in a browser: authenticated streaming, real tool/citation data, approval round-trip, reload persistence, Arcjet DRY_RUN/LIVE — Slice 6 (needs Convex dev sync + sign-in; `ARCJET_KEY` still empty).

---

## Blockers / questions

- [x] Convex login available for `npx convex dev` (verified: dev deployment `silent-gazelle-129`; `npx convex dev --once` works)
- [x] API key availability (dev): Firecrawl ✓ (live scrape verified), Inngest ✓ (local dev), Resend ✓ (live smoke done), SERVICE_SECRET ✓ (generated and set in `.env.local` + dev deployment), OpenRouter ✓ (set as of 2027-01-02; extraction/chat live smoke possible); Arcjet still empty (required for DRY_RUN logs + LIVE enforcement test in P5), Photon/Supermemory empty (P6)
- [x] Confirm proposed decisions in Decisions log

### 2027-01-02 — P6 execution (notifications/watch foundation)
- Added notification dispatch foundation: Resend `sendEmail` + welcome/deadline/match-drop/source-changed templates, `dispatch-notification` Inngest function (event-driven + 15m drain), Convex service endpoints for dispatch context/pending/delivery marking, and `notificationRequested` event contract.
- Reconciled 24h match drop: `onboarding-followup` now creates deduped `match_drop_ready` notification, deep-links to `/dashboard#match-drop`, and emits dispatch event; Convex cron remains a safety-net dedupe.
- Shipped settings UI (`/settings/notifications`) backed by `notifications.getPreferences/updatePreferences` (channels, lead days, timezone, quiet hours). Added watch manual trigger (`POST /api/watch/refresh` + "Check now" button) and source-change watcher fan-out notifications in `service.recordWatchCheck` (deduped per source/content hash).
- Verification: `pnpm typecheck` ✅, `pnpm test` ✅ (152), `pnpm lint` ✅. Not yet live-smoke verified: Resend delivery in deployed env, Photon channel delivery, Supermemory sync/delete, simulated deadline-change end-to-end proof.
- Files: `lib/notifications/email.ts`, `lib/contracts/events.ts`, `convex/{notificationDispatch,service,http,validators,notifications}.ts`, `inngest/functions/{dispatch-notification,index,onboarding-followup}.ts`, `app/api/{inngest,watch/refresh}/route.ts`, `app/(app)/settings/notifications/page.tsx`, `components/settings/notification-preferences-form.tsx`, `components/watch/check-now-button.tsx`, `app/(app)/watch/page.tsx`, `TODO.md`.

### 2027-01-02 — P6 execution (Photon + Supermemory + cleanup)
- Added `lib/notifications/photon.ts` (Telegram-first/WhatsApp, graceful skip) and wired Photon into `dispatch-notification` external delivery (email+Photon delivery marking per notification).
- Extended `lib/memory/supermemory.ts` with profile-summary sync + delete helpers; added Convex `memoryActions` (sync/delete) scheduled from `profiles.upsert/completeOnboarding` and `account.deleteMyData` (Convex-owned data cleanup + Supermemory deletion schedule).
- Updated `.env.example` with `PHOTON_API_URL`. Verification: `pnpm typecheck` ✅, `pnpm test` ✅ (152), `pnpm lint` ✅, `npx convex codegen --typecheck=disable` ✅.
- Files: `lib/notifications/{photon.ts,dispatch-notification.ts}`, `lib/memory/supermemory.ts`, `convex/{memoryActions.ts,account.ts,profiles.ts,service.ts}`, `.env.example`, `TODO.md`.

### 2027-01-02 — P7 baseline + e2e smoke harness (slice 1)
- Ran full P7 gates: `pnpm typecheck` ✅, `pnpm lint` ✅ (Biome, 256 files), `pnpm test` ✅ (20 files/152 tests), `pnpm build` ✅ (Next 16.5.3 Turbopack, 27 routes). Marked P7 in progress in status snapshot.
- Added Playwright harness (`playwright.config.ts`, `pnpm start` webServer on port 3210) + public smoke e2e (`tests/e2e/smoke.spec.ts`: landing CTA, sign-in form, opportunities discovery surface, protected-route redirect) — 4/4 passing. Added skipped scaffold for auth-dependent critical journeys (`tests/e2e/critical-journeys.spec.ts`, env-gated by `E2E_AUTH_EMAIL/PASSWORD`).
- Updated P7 TODO checklist to reflect verified gates/coverage honestly (diff-focused unit case and full authenticated e2e journeys still pending). Added Playwright artifacts to `.gitignore`.
- Files: `playwright.config.ts`, `tests/e2e/smoke.spec.ts`, `tests/e2e/critical-journeys.spec.ts`, `.gitignore`, `TODO.md`.

### 2027-01-02 — P7 hardening/metadata (slice 2)
- Hardened opportunity detail ([components/opportunities/opportunity-detail-view.tsx](/home/afuhflynn/Projects/AfuhLabs/Hackathons/convex-build-break-w3/components/opportunities/opportunity-detail-view.tsx)): mobile action rail now visible (was desktop-only), wired real eligibility verdict/relevance from `api.eligibility.getForOpportunity`, fixed broken watch action, made Start/Open application functional (creates app + routes), added external-link/sr-only cues and demo/verification badges.
- Hardened evidence drawer ([components/opportunities/evidence-drawer.tsx](/home/afuhflynn/Projects/AfuhLabs/Hackathons/convex-build-break-w3/components/opportunities/evidence-drawer.tsx)): connected search input (was dead), added filtered-empty state and accessible label.
- Metadata/OG pass: confirmed `next/font` with `display: swap` in [app/layout.tsx](/home/afuhflynn/Projects/AfuhLabs/Hackathons/convex-build-break-w3/app/layout.tsx); added OpenGraph/Twitter metadata + dynamic OG image route ([app/opengraph-image.tsx](/home/afuhflynn/Projects/AfuhLabs/Hackathons/convex-build-break-w3/app/opengraph-image.tsx)); favicon already present.
- Verification: `pnpm typecheck` ✅, `pnpm lint` ✅, `pnpm test` ✅ (152), existing Playwright smoke still green from slice 1 (not rerun this slice).
- Files: `components/opportunities/opportunity-detail-view.tsx`, `components/opportunities/evidence-drawer.tsx`, `app/layout.tsx`, `app/opengraph-image.tsx`, `tests/e2e/critical-journeys.spec.ts`, `TODO.md`.

### 2027-01-02 — P7 completion pass (code-complete, deploy-blocked)
- Completed remaining code-side P7 work: opportunity detail hardening (mobile action rail, real verdict/relevance, working start/open application), evidence drawer search/filtered-empty state, dashboard loading skeletons for deadlines/apps/discoveries, OG/Twitter metadata + dynamic OG image (`/opengraph-image`), copy/hype scan (no hype terms found), and watch diff/change-summary utility + unit test.
- Test/quality gates green after fixes: `pnpm typecheck` ✅, `pnpm lint` ✅, `pnpm test` ✅ (21 files / 157 tests), `pnpm build` ✅. Playwright smoke (4/4) and console-health (1/1) pass; auth-critical e2e journeys remain env-gated (`E2E_AUTH_EMAIL/PASSWORD`) because they require seeded Convex auth.
- Blocked by environment/human action (not code): Convex prod deploy/env vars, Vercel prod deploy/env vars (`ARCJET_MODE=LIVE`), Inngest Cloud sync, production smoke test, Lighthouse capture, 3-min demo video recording.
- Files: `components/opportunities/opportunity-detail-view.tsx`, `components/opportunities/evidence-drawer.tsx`, `components/dashboard/dashboard-view.tsx`, `app/layout.tsx`, `app/opengraph-image.tsx`, `lib/watch/change-summary.ts`, `tests/unit/watch-diff.test.ts`, `tests/e2e/{smoke,console,critical-journeys}.spec.ts`, `playwright.config.ts`, `.gitignore`, `TODO.md`.
