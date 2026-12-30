# Phase 4 — Core Product UX + Full Onboarding Vision

> Locked 2026-12-30. Companion to [`../../BUILD_PLAN.md`](../../BUILD_PLAN.md) and [`../../TODO.md`](../../TODO.md).
> Phase 4 window: Dec 31 – Jan 1 (WAT). Hard submission cutoff Jan 4 07:59 UTC; target submit Jan 3.

> **Scope directive (founder, 2026-12-30): NO scope cuts and NO deferrals within Phase 4.** Every one of the 12 onboarding beats — including the adaptive AI question engine, document upload/analysis, social-profile enrichment, and AI profile review — ships, and every P4 surface (app shell, command palette, notifications, discovery, detail, applications, saved, dashboard, watch, landing) is fully implemented. "Deterministic fallback" exists solely so a missing/rate-limited AI key never blocks a screen; it is resilience, not a removed feature. P5 (copilot chat) and P6 (watch refresh engine / notification delivery) remain separate phases.

## 0. Locked decisions (founder, 2026-12-30)

1. **Onboarding = full 12-screen vision** (adaptive AI follow-ups, document upload, social enrichment, AI profile review), shipped in vertical slices with deterministic fallbacks. A **Quick Start** path remains available.
2. **Visual system = "Modern warm desk"**: keep the Bone/Paper + Clay + moss/ochre/rust palette; modernize type, shape, depth, density. The Fraunces "old book" serif is removed from headings.
3. **Type**: **Sora** (display) + Geist (body) + Geist Mono (data/labels).
4. **Onboarding gate**: hard gate on personalized app surfaces; the public catalogue (`/opportunities`, `/opportunities/[slug]`, `/`) stays browsable without onboarding (and without an account). Save/apply actions on public pages route through sign-in → onboarding → back.
5. Execution: small Conventional Commits to `main`, pushed after every slice; `typecheck` + `lint` + `test` + `build` stay green.

### Gate matrix

| Surface | Anonymous | Signed-in, no profile / incomplete onboarding | Onboarded |
| --- | --- | --- | --- |
| `/`, `/opportunities`, `/opportunities/[slug]` | Public marketing chrome; browse only | Public/app adaptive chrome; browse; save/apply prompts onboarding | Full app chrome + save/eligibility |
| `/dashboard`, `/saved`, `/applications`, `/applications/[id]`, `/watch`, `/research`, `/profile`, `/settings/*`, `/review` | Proxy → `/sign-in?next=…` | Server guard + client gate → `/onboarding?next=…` | Full app |
| `/onboarding` | Proxy → sign-in | Wizard (resumable) | Redirect to `/dashboard` (unless `?edit=1`) |

The proxy stays cookie-only (no Convex calls — BUILD_PLAN §4). Real enforcement is the server guard plus the reactive client gate.

---

## 1. Design system — "Modern warm desk"

References: `im1` centered welcome, `im2` progress/form, `im3` searchable checkbox grid + sticky bottom bar, `im5` section rail + content + assistant, `im6` floating icon sidebar + feature/recents cards + pastel category pills + row list.

### Tokens / fonts (`app/layout.tsx`, `app/globals.css`)

- Add **Sora** via `next/font/google` as `--font-display` (weights 500/600/700/800); remove Fraunces. Keep Geist Sans + Geist Mono. All existing `font-display` usages re-skin automatically.
- Headings: Sora 600/700, `tracking-tight`, balanced; body stays Geist 15–16px; mono only for deadlines, IDs, hosts, timestamps, state labels.
- Radius: controls `rounded-xl`, cards `rounded-2xl`, feature/sidebar `rounded-3xl`, chips/pills `rounded-full`. Raise `--radius` to ~0.8rem.
- Add shadows (light + dark): `shadow-card` (`0 1px 2px rgba(19,23,21,.05), 0 10px 30px -16px rgba(19,23,21,.25)`) and `shadow-float` for sidebar/popovers; dark equivalents.
- Add category color tokens (`--cat-scholarship … --cat-other`, light + dark) exposed as Tailwind colors for pastel chips/tiles (full class strings in a map — no dynamic class construction).
- Keep semantic `eligible / potentially-eligible / not-eligible` tokens and the clay/indigo accents.

### New shared primitives (`components/ui` + `components/shared`)

- `PageHeader` (mono eyebrow optional, Sora title, description, actions slot).
- `StateViews`: `CardSkeletonGrid`, `ListSkeleton`, `EmptyState` (icon + title + body + action), `ErrorState` (retry + request id).
- `Chip` / `FilterChip` (active state + remove), `SegmentedControl` (view toggle), `ConfirmDialog` (built on Dialog), `CountdownText`.
- Domain: `DoorGlyph` (clean arch/door SVG), `EligibilityStamp` (pill + glyph, sm/md/lg), `RelevanceBar`, `DeadlineChip` (overdue/≤3d rust, ≤7d ochre, else muted; rolling/open variants), `SourceBadge` (host + verified/demo + last checked), `CategoryChip` (pastel per category).
- Motion: 150–250ms ease-out, stagger capped, `prefers-reduced-motion` respected. No purple/blue gradients, no glassmorphism.

---

## 2. App shell, navigation & gate

### Routes / layouts

- Add `app/(app)/layout.tsx`: thin **server** component (no cookie read → stays cache-friendly) rendering `<AppShell>{children}</AppShell>`.
- `AppShell` (`components/app-shell/app-shell.tsx`, client):
  - `useConvexAuth()` + `useQuery(api.profiles.getMine)`; computes `isAuthed`, `onboarded`, route class via `lib/security/routes.ts` helpers.
  - Renders **floating desktop sidebar** (`components/app-shell/sidebar.tsx`): brand/door mark, Dashboard, Discover, Saved, Applications, Watch, Review (reviewer-aware), counts (saved/applications/watch/unread), **Add opportunity** primary CTA, user menu. Collapsible to icon rail (localStorage).
  - **Topbar**: mobile menu, breadcrumb/title from pathname, ⌘K trigger, Add (sm+), notification bell, theme toggle, avatar dropdown (Profile, Settings, Sign out).
  - **Mobile**: top bar + fixed bottom tab bar (Dashboard / Discover / Saved / Applications / More) with safe-area padding; "More" opens a Sheet with Watch/Review/Settings/Profile + Submit.
  - **Command palette** (`command-palette.tsx`, cmdk): nav, live opportunity search (`opportunities.search/list`), submit-URL action, jump to applications/saved. `⌘K`/`Ctrl+K`.
  - **Notification bell** (`notification-bell.tsx`): `unreadCount` + `listMine`, mark-read / mark-all-read, type icons, relative time, deep links.
  - **Global submit provider** (`submit-url-provider.tsx`): one controlled `SubmitUrlDialog` opened from sidebar/topbar/palette/empty states.
  - **Onboarding gate** (`onboarding-gate.tsx`): for gated prefixes, show branded shell skeleton while auth/profile load; unauthenticated → sign-in card/redirect; authed-but-incomplete → `router.replace('/onboarding?next=' + pathname)`; never render gated children to an incomplete user.
- Add `ONBOARDING_GATED_PREFIXES` + `requiresOnboarding(pathname)` to `lib/security/routes.ts` (excludes `/opportunities`).
- Server guard `lib/auth/guards.ts` → `requireOnboarded(nextPath)`: token check + `fetchAuthQuery(profiles.getMine)` + redirect to sign-in or `/onboarding?next=…`. Used by every gated page (no-flash hard redirect).
- Refactor the five existing pages (`dashboard`, `opportunities`, `profile`, `review`, `settings/notifications`) to **content-only** roots (drop their own `<main className="min-h-screen … px-…">`; shell supplies padding; pages keep their `max-w-*`).
- Public marketing header/footer (`components/marketing/*`) used by the landing and by the anonymous variant of the shell on `/opportunities`.

---

## 3. Backend & contract additions

### Schema (`convex/schema.ts`, `convex/validators.ts`)

Extend `profiles` with **optional** fields (engine contract stays stable):

- Identity extras: `legalFirstName?`, `legalLastName?`, `gender?`, `pronouns?`.
- Location extras: `cityOrRegion?`, `additionalCitizenships: string[]`, `eligibleCountries: string[]`, `willingToRelocate?`, `relocationRegions: string[]`, `internationalTravel?`, `passportCountry?`.
- Education/professional extras: `highestQualification?`, `employmentStatus?`, `opportunityTiming?`.
- Structured: `goals: { fourYear?, academic?, career?, entrepreneurship?, skillsToDevelop: string[], exposure?, financial?, impact? }` (all optional), `support: { challenges: string[], supportNeeded: string[], other? }`, `socialLinks: { platform: string, url: string }[]`.
- Attribution/consent: `referralSource?`, `referralDetail?`, `marketingConsent?`, `marketingConsentAt?`, `onboardingPath?` (`quick`|`full`), `onboardingVersion?`, `aiReviewAcceptedAt?`.

Extend `profileDrafts.draft` with the same optional fields plus `experiences: ExperienceDraft[]` (client temp ids) and `screenIndex?`, `completedScreens: string[]`.

New tables:

- `profileExperiences`: `userId`, `kind` (`work|internship|fellowship|competition|education|volunteer`), `title`, `organization`, `location?`, `startDate?`, `endDate?`, `current?`, `description?`, `achievements: string[]`, `order`, timestamps; index `by_user`.
- `profileDocuments`: `userId`, `kind` (`cv|transcript|certificate|portfolio|other`), `fileName`, `storageId: v.id("_storage")`, `mimeType`, `sizeBytes`, `status` (`uploaded|analyzing|analyzed|failed`), `extractedText?`, `analysis?` (object), `confirmedAt?`, timestamps; index `by_user`.

Extend `notificationPreferences` with `opportunityAlerts?`, `weeklyDigestEnabled?`, `digestFrequency?` (`daily|weekly`).

### Convex functions

- `profiles.ts`: extend `profileDraftFields`; add **`completeOnboardingV2`** (transactional: upsert profile with all fields, replace `profileExperiences`, upsert `notificationPreferences`, clear draft, set `onboardingCompletedAt`/`firstMatchDropAt`/path/version, recompute assessments). Keep `completeOnboarding` v1 for existing tests/back-compat.
- `onboardingExtras.ts` (new): `generateUploadUrl`, `addDocument`, `listDocuments`, `deleteDocument` (owner + `storage.delete`), `setDocumentAnalysis`; `listExperiences`/`replaceExperiences` for later `/profile` editing.
- `sources.ts` (new): public `getByOpportunity({ opportunityId })` → source doc (evidence, domain, verification, timestamps).
- `watch.ts` (new): `listOverview` (watch-enabled saved rows + opportunity + source cadence), `listChanges` (snapshots for the user's saved opportunity ids, joined to opportunities, newest first). **Read-only in P4**; refresh engine is P6.
- `applications.ts`: add `getMine({ applicationId })` (owner-scoped, joined opportunity), `remove` (owner), `listMineWithProgress` (application + opportunity + `taskTotal`/`taskDone`).
- Follow existing auth/ownership/rate-limit conventions; add `returns` validators.

### Shared contracts (`lib/contracts/`)

- New `onboarding.ts`: enums + `experienceEntrySchema`, `socialLinkSchema`, `goalsSchema`, `supportSchema`, `onboardingDraftV2Schema`, `completeOnboardingV2Schema`, screen validation map.
- New `onboarding-ai.ts`: `followUpQuestionSchema` (`{ id, prompt, helperText?, fieldTarget?, inputType, options? }`), follow-up request/response, `profileSynthesisSchema` (sections → fields/values/suggestions + summary), `enrichmentSchema`.
- Extend `notification.ts` prefs schema for digest fields.

### AI / enrichment routes (server-only, Zod, Arcjet where configured, never auto-write)

- `POST /api/onboarding/follow-ups` → `lib/ai/onboarding.ts#generateFollowUps` (OpenRouter free chain) with **deterministic fallback** from the question engine.
- `POST /api/onboarding/synthesize` → structured AI profile review; **fallback deterministic synthesis** from form values so Review always renders.
- `POST /api/onboarding/enrich` → SSRF-guarded Firecrawl scrape of social URLs + AI extraction of skills/bio/experiences; per-URL errors; returns suggestions only.
- All AI output Zod-validated; AI suggestions are applied only via explicit user accept in Review.

### Document handling

- Real Convex storage upload (`generateUploadUrl` → POST → `storageId` → `addDocument`).
- Client-side text extraction `lib/onboarding/extract-document.ts`: `.txt/.md` direct; PDF via lazy `pdfjs-dist`; DOCX via lazy `mammoth` (dynamic imports; main-thread/legacy worker to avoid Turbopack worker config risk). Cap extracted text (~20k chars). Failure never blocks upload — user can paste text.
- "Analyze with AI" requires the explicit consent checkbox; extracted text feeds `/synthesize`; resulting skills/experiences are suggestions.

---

## 4. Onboarding Full Vision (12 beats)

### Flow engine (UI-independent)

- `lib/onboarding/flow.ts`: screen graph, depth paths, per-screen Zod validation, required/optional, skip rules, progress, `next/back` resolution, `next` redirect safety.
- `lib/onboarding/question-engine.ts`: pure missing-info detection over the draft + deterministic highest-value follow-ups (nationality/age/education/funding/location/goals), so adaptation works with no AI key.
- The wizard (`components/onboarding/onboarding-wizard.tsx`, refactored from 793 lines) becomes an orchestrator: draft state, debounced autosave to `saveDraft` (extended), screen switch, sticky bottom bar, resume. Screens live in `components/onboarding/screens/*`; reusable fields in `components/onboarding/fields/*`.

### Paths

- **Quick Start (~3–4 min)**: Welcome/depth → Identity → Location → Education → Interests + Goal → Review → Handoff. (Same required core as today, restyled.)
- **Full Profile (~10 min)**: Welcome → Identity → Location → Education & Experience → Interests → Goals (adaptive) → Challenges → Profiles & Documents → Referral → Preferences → AI Review → Handoff.

### Screens

1. **Welcome** (`im1`): door mark, "Let's open the right doors.", depth choice cards (Quick / Full), time estimate, privacy + autosave note, resume.
2. **Identity** (`im2`): preferred name*; legal first/last (collapsible, "used on official forms"); DOB or age range; gender; pronouns; "why we ask" inline info.
3. **Location & background**: residence*, city/region, nationality*, additional citizenship, eligible countries, relocation toggle + regions, international travel, passport country/visa notes.
4. **Education & professional**: level*, highest qualification, institution, field*, graduation year, employment status, experience years, skills tag input, repeatable **experience/program entries** (work/internship/fellowship/competition) with achievements.
5. **Opportunity interests** (`im3`): searchable checkbox tile grid of 12 categories (icons + pastel selected state), actively-looking multi-select, funding, countries, work modes, timing.
6. **Goals & ambitions**: 4-year ambition + academic/career/entrepreneurship/skills/exposure/financial/impact prompts; **`FollowUpPanel`** (AI contextual questions with deterministic fallback; answers map to known fields or append to goal/support text).
7. **Challenges & support**: challenge tiles (financial, info gap, experience, connectivity, mentorship, applications, networks, direction) + support-needed tiles + other.
8. **Profiles & documents**: social link rows (LinkedIn/GitHub/X/Facebook/Portfolio/Website/Scholar) + "Research my profiles" enrichment; document dropzone (CV/transcript/cert/portfolio), upload progress, list with status/delete, consent checkbox, AI analyze → suggested skills/experiences.
9. **Referral source**: icon tile grid (Google, YouTube, LinkedIn, Facebook, Instagram, X, TikTok, WhatsApp, Telegram, friend, university, community, AI, other).
10. **Communication preferences**: in-app/email/opportunity alerts/deadline reminders/weekly digest toggles, lead days, frequency, quiet hours, timezone; **separate** marketing consent (default off).
11. **AI Profile Review** (`im5`-ish summary rail): AI synthesis card ("What we heard") with regenerate; grouped sections (Identity, Location, Education, Professional, Interests, Goals, Challenges, Profiles, Preferences) with edit-jump; AI-suggested fills shown as explicit "Add" chips; completeness meter; confirm → `/api/onboarding/complete` (v2) → handoff.
12. **Handoff** (existing 24h screen redesigned): drop time in user TZ, live index count, 3 beats, browse/submit/notify actions; honor `?next=` with a contextual "Continue to …" action.

### Completion / resume / gate

- Draft autosave includes `screenIndex` + `path` + `completedScreens`; reload restores exact screen.
- Required core (name, residence, nationality, education level, field, goal, ≥1 category/funding/location) gates completion; every optional screen is skippable.
- After completion, `?next=` (validated as a local path) is offered as the primary continuation; default `/dashboard`.
- `/profile` reuses the same field components in a sectioned editor (so data is editable later), backed by `profiles.upsert`/v2-style update.

---

## 5. Product surfaces (P4 exit journey)

### Discovery `/opportunities` (rebuild)

- URL-synced state (`q, cats, funding, locations, modes, education, deadline, eligibility, sort, view, page`) via a tiny `useUrlFilters` (`useSearchParams` wrapped in `<Suspense>`).
- Data: text query → `opportunities.search`; otherwise `opportunities.list({ limit: 100 })`; plus `eligibility.listMine`, `saved.listMine`, `applications.listMine` for maps. All facet filtering/sorting/pagination in pure `lib/opportunities/filters.ts` (unit-tested).
- UI: search input (debounced), filter popovers/sheets (category, location, mode, funding, education, deadline window, eligibility), sort (deadline / newest / relevance), result count, active-filter chips, grid/list toggle, numbered pagination or load-more, `OpportunityRow` (im6-style) + `OpportunityCard`, skeletons shaped like rows/cards, empty (clear filters + submit URL) and error states.
- Eligibility filter disabled with sign-in hint for anonymous.

### Detail `/opportunities/[slug]` (new)

- Server page awaits `params` (Next 16) → client `OpportunityDetailView`; queries: `getBySlug`, `sources.getByOpportunity`, `eligibility.getForOpportunity`, `saved.getMineForOpportunity`, `applications.getMineForOpportunity`.
- Two-column: main numbered sections **01 Overview · 02 Eligibility · 03 Funding & benefits · 04 Documents · 05 Dates & constraints · 06 How to apply · 07 Source & verification**; sticky rail with verdict card (stamp + relevance bar + reasons + reassess), deadline countdown, Save + Watch popover (cadence/note), Start/Open application, key facts.
- `EligibilityReceipt`: per-criterion rows (requirement, your value, pass/fail/unknown, quote, source), missing-info callout, engine version + assessed time.
- `EvidenceDrawer` (Sheet): source meta + evidence quotes grouped by field; inline source chips in sections open the drawer at the matching field. Demo/unverified records show an explicit notice.
- Start application → `applications.create` (+ ensure saved) → toast → `/applications/[id]`.

### Applications

- `/applications`: board (5 stage columns, default) + TanStack Table toggle (verify v9 API against installed types); board cards show title/org, deadline chip, task progress, stage menu, open detail; table has stage select + row menu (open/delete via `ConfirmDialog`); stage changes call `updateStage` with toast; empty state → Discover.
- `/applications/[id]`: header (title/org, stage dropdown, delete), stage timeline (Preparing → Submitted → Interview → Accepted/Rejected with timestamps), tasks (checklist, add-task dialog with type/due, toggle, delete, progress), notes debounced autosave with saved indicator, rail with linked opportunity + stamp + deadline + source.

### Saved `/saved`

- Tabs All / Watching + sort; rows with stamp, deadline, watch switch + cadence, note popover, remove (undo toast), Start/Open application; rich empty state.

### Dashboard `/dashboard` (rebuild with real data)

- Greeting + date + quick actions; completion meter; `MatchDropCard`; recommended matches (top assessments with stamp/score/reasons); upcoming deadlines (pure selector over saved+applications+opps); in-progress applications with stage/progress; recent discoveries; submit-URL card. Every region has skeleton + empty state.

### Watch `/watch` (read-only)

- Summary (watched count, sources, recent changes); watched-source rows (domain, cadence, last/next check); change feed from snapshots with field diffs (previous → current) and initial-capture entries; empty state → Saved. Manual refresh ships in P6.

### Landing `/` (modern rebuild)

- Marketing header/footer; asymmetric hero with bold Sora headline + live index-card stack (client island, im6 Top Pick/Recently Saved motif) + floating verdict chip; source/trust strip; 3 numbered steps; live opportunity preview rows; eligibility receipt preview; category tiles → filtered `/opportunities`; final CTA; footer. Optional 2–3 generated warm brand images (`public/images/`) for hero/welcome via the image tool, used with `next/image`.

---

## 6. Slice sequence & commits

| # | Slice | Key files | Exit check |
| --- | --- | --- | --- |
| 0 | Plan + tracker | `docs/plans/phase-4-plan.md`, `TODO.md` | Plan committed |
| 1 | Design foundation + shell + gate | fonts/tokens, `components/app-shell/*`, `(app)/layout.tsx`, `lib/auth/guards.ts`, route constants, refactored pages | Shell renders; ⌘K/bell/nav work; incomplete user redirected; `build` green |
| 2 | Onboarding v2 backend | schema/validators, `profiles.completeOnboardingV2`, `onboardingExtras`, contracts, AI routes, storage | `convex dev --once`; convex tests; route fallbacks |
| 3 | Onboarding v2 UI | `lib/onboarding/*`, screens/fields, wizard refactor, review, handoff restyle, `/profile` reuse | Quick + Full paths complete; resume; gate returns user; AI-off still works |
| 4 | Discovery | filters lib + tests, discovery page, cards/rows, filter bar, pagination | URL-synced browse/filter/sort/paging |
| 5 | Detail + actions | detail route, receipt, evidence drawer, save/watch, start application | Eligibility + evidence + save + apply works |
| 6 | Applications | board/table, detail, tasks, notes, delete | Stage move + task + note journey |
| 7 | Saved + Dashboard + Watch | three pages + selectors + watch queries | All surfaces real, empty/loading states |
| 8 | Landing + imagery | marketing components, landing, images | Landing fast + live + responsive |
| 9 | Harden + docs | a11y/responsive pass, tests, TODO/hackathon, push | All gates green; P4 exit journey manual pass |

Each slice may be split into multiple small commits. Slices 4–7 are the **demo-critical path** and take schedule priority if the advanced onboarding extras slip; every onboarding screen still ships, with AI/doc/enrichment degrading to deterministic/paste/manual.

## 7. Testing & quality gates

- **Vitest (new)**: filter/URL-state selector, deadline urgency, stage config, onboarding flow/validation, question-engine deterministic follow-ups, synthesis fallback.
- **Convex (`convex/p4.test.ts`)**: v2 completion writes profile + experiences + prefs and clears draft; document ownership/delete; watch list scoping; application `getMine`/`remove`/progress ownership; public source query.
- Keep the existing 75 tests green. Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` after each slice.
- Manual matrix: light/dark, 360/390/768/1280/1440, keyboard-only, dialog focus/ESC, reduced motion, slow network skeletons.
- Update `TODO.md` checkboxes/progress + Decisions log and `hackathon.md` evidence at phase end; push to `main`.

## 8. Risks & mitigations

- **Scope (full onboarding + all P4 pages)** → vertical slices; core journey protected; all AI has deterministic fallback; Quick path; optional screens skippable.
- **PDF/DOCX in browser/Turbopack** → lazy dynamic imports, main-thread parsing, paste-text fallback; upload itself always works.
- **OpenRouter free rate limits** → rule-based question engine + deterministic synthesis; never block completion.
- **Convex schema/codegen drift** → `npx convex dev --once` after schema edits; commit `_generated`.
- **Cache Components + `useSearchParams`** → Suspense-wrapped client islands; no cookies in the shell layout.
- **TanStack Table v9 API differences** → verify against installed `node_modules/@tanstack/react-table` types before building the table; board is the primary view.
- **Scope creep into P5/P6** → no copilot chat, no watch refresh engine, no drag-and-drop, no auto-filled applications in P4.

## 9. P4 definition of done

A fresh user can: sign up → be gated into the modern onboarding (Quick or Full, incl. optional AI/docs/social) → land on the 24h handoff → browse/filter the catalogue → open an opportunity with eligibility receipt + evidence → save/watch → start an application → add a task → move its stage → see it on Dashboard/Saved/Applications/Watch; the landing is polished and live; every state is intentional at all breakpoints; all automated gates pass; work is committed and pushed.
