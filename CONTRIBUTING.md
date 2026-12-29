# Contributing to OpenDoor — Git & Delivery Workflow

OpenDoor ships in phases (see [`BUILD_PLAN.md`](./BUILD_PLAN.md) and [`TODO.md`](./TODO.md)). We keep `main` healthy and document every meaningful change.

Repository: `https://github.com/afuhflynn/opendoor`  
Default branch: `main`

---

## 1. Branching / delivery mode

**Current project direction (hackathon build):** commit and push on `main` frequently so progress is always visible.

- `main` is the active branch. Keep it in a buildable state.
- Commit after every coherent feature/fix/docs slice (small commits, not one giant dump).
- Push to GitHub after each commit or small batch of commits.
- When a phase/feature is ready for review, open a PR with full context (or a follow-up review PR) using the PR template.

**Preferred review flow (when used):** create a phase/feature branch from `main` and open a PR.

| Type | Pattern | Example |
| --- | --- | --- |
| Phase work | `feat/p<phase>-<slug>` | `feat/p0-foundation`, `feat/p1-auth-onboarding` |
| Feature inside a phase (optional) | `feat/<slug>` | `feat/eligibility-receipt` |
| Bug fix | `fix/<slug>` | `fix/deadline-timezone` |
| Chore / tooling | `chore/<slug>` | `chore/ci-workflow` |
| Docs | `docs/<slug>` | `docs/readme-demo` |

Rules:

1. Never force-push `main`.
2. Keep commits focused and easy to review.
3. For phase-branch PRs, branch from updated `main` (`git switch main && git pull --ff-only && git switch -c feat/p<phase>-<slug>`).
4. Delete merged feature branches.

## 2. Commit cadence & conventions

Commit **early and often** — after every coherent, working change (typically every 15–60 minutes of work, never one giant end-of-phase commit). Push each commit to the feature branch immediately so work is visible and reviewable.

**Format: Conventional Commits**

```
<type>(<scope>): <short imperative summary>

<why this change exists, what changed, anything a reviewer must know>

Validation: <commands run / manual checks>
Refs: <TODO IDs, e.g. P0.3, P1.7>
```

Allowed types: `feat`, `fix`, `chore`, `docs`, `refactor`, `test`, `style`, `ci`, `perf`, `build`.
Common scopes: `auth`, `proxy`, `arcjet`, `convex`, `eligibility`, `ingest`, `firecrawl`, `inngest`, `ai`, `research`, `notifications`, `watch`, `ui`, `design`, `testing`, `docs`, `repo`.

Good examples:

- `feat(proxy): add security headers and optimistic auth redirects`
- `feat(eligibility): evaluate nationality, age and education rules deterministically`
- `test(eligibility): cover unknown criteria and fail-wins precedence`
- `docs(plan): record proxy and arcjet security decisions`

Rules:

- Imperative subject, ≤ 72 characters, no trailing period.
- Body explains **why**, not just what; reference `TODO.md` task IDs.
- One logical change per commit; don't mix refactors with behavior changes.
- Never commit real secrets, `.env`, `.env*.local`, keys, tokens, cookies, personal data, `.next/`, or `node_modules/`. **Do commit `.env.example`** (names + documentation only) and update it whenever a library/integration adds env vars.
- Commit generated Convex client types (`convex/_generated/`) when they are needed for CI typecheck. Do not hand-edit them.

## 3. Push cadence

- After every commit: `git push -u origin <branch>` (first push) or `git push`.
- Rebase on `main` regularly to avoid drift: `git fetch origin && git rebase origin/main`, then `git push --force-with-lease`.
- Open the PR as a **draft early** once the branch has its first meaningful commit if the work spans more than a few hours, so progress is visible.

## 4. Pull requests (one per phase or feature)

Open a PR at the end of every phase and every notable feature. Use the GitHub CLI with the repository PR template:

```bash
gh pr create \
  --base main \
  --head feat/p0-foundation \
  --title "feat(p0): foundation, proxy security and design tokens" \
  --body-file /tmp/opencode/pr-p0.md
```

A PR is **not ready for review** until its description includes:

1. **Summary** — what this PR delivers and which phase/TODO items it closes.
2. **What changed** — bullets grouped by area with key file paths.
3. **How to test** — exact commands + manual steps.
4. **Evidence** — screenshots/GIFs for UI changes (light + dark, mobile + desktop where relevant), test output summary, curl/browser evidence for security behavior.
5. **Trust & security notes** — auth/ownership checks, Arcjet rules touched, external data validation, no secrets added.
6. **Data & config changes** — Convex schema/index changes, new env var **names** (never values), migrations/seed implications.
7. **Risks / follow-ups / deliberately deferred items**.
8. **Checklist** — the PR template boxes, including `TODO.md` updates and `hackathon.md` impact.

### PR body template

```markdown
## Summary
Phase P0 — foundation, security guardrails, and design tokens. Closes P0.1–P0.12.

## What changed
- `proxy.ts`, `lib/security/*`: security headers + optimistic cookie redirects (Arcjet stays in route handlers).
- `app/globals.css`, `app/layout.tsx`: OpenDoor "Bone & Ink" tokens and Fraunces/Geist type system.

## How to test
- `pnpm typecheck && pnpm lint && pnpm test && pnpm build`
- `pnpm dev`, visit `/dashboard` signed out → redirected to `/sign-in?next=/dashboard`

## Evidence
- [screenshots / test output]

## Trust & security
- No Arcjet call inside `proxy.ts`; route-handler profiles added in `lib/security/arcjet.ts`.
- No new secrets; env names documented in `.env.example`.

## Data & config
- No schema changes yet. New env names: `ARCJET_MODE`, `ARCJET_ENV`.

## Risks / follow-ups
- Convex deployment init pending credentials (see TODO blockers).

## Checklist
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` pass
- [ ] `TODO.md` updated
- [ ] Screenshots for UI changes
- [ ] No secrets / personal data in diff
- [ ] `hackathon.md` reviewed for evidence updates
```

### Review, checks & merge

Recommended repository setup (configure once with `gh` / GitHub UI):

- Branch protection on `main`: require PR before merging, require status check `CI / verify`, require branches up to date, disallow force pushes.
- Enable auto-delete of head branches after merge.

Review flow:

1. CI runs on every push/PR: install → `pnpm typecheck` → `pnpm lint` → `pnpm test` → `pnpm build`. A PR is reviewable only when CI is green.
2. Self-review the diff (`gh pr diff`) against the checklist and `BUILD_PLAN.md` exit criteria for the phase.
3. Vercel preview deployment (once connected) is smoke-tested for UI phases.
4. Merge with **Squash and merge** so `main` gets one clean commit per PR whose message is the PR title + description. Delete the branch.
5. After merge: update `TODO.md` status snapshot, append to the Progress log, update `hackathon.md` if repository evidence changed, then start the next phase branch from updated `main`.

```bash
gh pr checks --watch
gh pr merge --squash --delete-branch
```

### Emergency fixes

For a broken `main`, branch `fix/<slug>`, open a PR with the `fix` title, merge as soon as CI is green. Never force-push `main`.

## 5. Definition of Done (every PR)

- [ ] Exit criteria for the phase/feature in `BUILD_PLAN.md` are met.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` pass locally and in CI.
- [ ] New behavior has tests where practical (Vitest / Convex tests / Playwright for critical journeys).
- [ ] UI changes verified in light + dark and at 360 / 768 / 1280 widths, with screenshots in the PR.
- [ ] Auth, ownership, Arcjet/rate-limit, and external-data validation considered and noted.
- [ ] `TODO.md` checkboxes updated; `hackathon.md` updated when new real evidence (Convex features, partner integrations, deployment URLs) exists.
- [ ] No secrets, personal data, or `.env` values in diff or logs.
- [ ] PR description complete and linked to phase/TODO IDs.

## 6. Phase rhythm (what happens at the end of each phase)

1. Finish remaining `TODO.md` items on the phase branch with small commits, pushed continuously.
2. Run all local checks and manual smoke tests.
3. Open the phase PR with the full description + screenshots.
4. Verify CI and Vercel preview (when available).
5. Self-review the diff; address comments/findings with new commits.
6. Squash-merge to `main`; delete branch.
7. Update `TODO.md` (status snapshot + Progress log) and `hackathon.md` (if evidence changed) on a short `docs/p<phase>-log` branch or directly as part of the next docs PR (docs-only changes may go through a PR too; keep `main` consistent).
8. Confirm `main` deploys cleanly, then create the next phase branch.

## 7. Useful commands

```bash
# Start a phase branch from fresh main
git switch main && git pull --ff-only && git switch -c feat/p1-auth-onboarding

# Commit + push frequently
git add -A && git commit -m "feat(auth): wire better auth convex handler"
git push -u origin feat/p1-auth-onboarding

# Open a PR (draft early if needed)
gh pr create --draft --base main --fill

# Review checks and merge
gh pr checks --watch
gh pr status
gh pr merge --squash --delete-branch
```
