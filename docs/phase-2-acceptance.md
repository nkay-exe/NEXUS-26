# Phase 2 acceptance checklist

Phase 2 (Foundation) from the approved architecture proposal, revision 2, personal project mode.
Status as of 2026-12-16. "Verified" means checked by an automated test or a recorded run, linked below.

## Acceptance criteria from the proposal

| Criterion | Status | Evidence |
| --- | --- | --- |
| 100% of role-by-resource permission pairs covered by automated tests and passing | **Met** | `supabase/tests/db/access-matrix.test.ts` runs all 8 principals × 20 actions = 160 cells, plus a test that fails if any cell lacks an expectation or probe. A deliberately weakened policy produced 27 failures, showing the tests detect regressions. |
| Secret scan finds 0 secrets in code | **Met** | gitleaks 8.30.1 over full git history: 0 findings. Runs in CI on every pull request and push to `main`. |
| A backup restored on staging in a recorded rehearsal | **Partly met** | Rehearsed on the local Supabase stack (real Postgres 17 and Auth): counts matched, a restored user signed in, audit log stayed append-only ([log](runbooks/backup-and-restore.md#rehearsal-log)). **The hosted staging rehearsal needs your staging Supabase project.** |
| Every merge runs lint, type checks and tests | **Met once CI runs on GitHub** | `.github/workflows/ci.yml`: lint, type check, unit tests, build, database tests (Postgres 17), secret scan, dependency scan. To make it block merges, turn on branch protection for `main` (see below). |

## Deliverables

| Deliverable | Status |
| --- | --- |
| Repository, coding standards | Done: `CONTRIBUTING.md`, ADRs 1 to 4 |
| Automated checks on every change | Done: CI workflow, Dependabot |
| Staging and production | Documented ([environments runbook](runbooks/environments.md)); **you create the two Supabase projects and Vercel project** |
| Auth with MFA for staff | Done: e-mail confirmation, password rules, expiring reset links, TOTP MFA; staff rights only at `aal2`, enforced in the database |
| Four MVP roles | Done: learner, reviewer, admin, super admin, as data |
| Audit log | Done: append-only, records sign-up, sign-in, sign-out, MFA, password change, role changes, consent |
| Secrets handling | Done: no server secrets in the app; public env validated (rejects a secret key in a public variable); `.env*` git-ignored |
| Backups | Done: `scripts/backup.sh`, `restore.sh`, `verify-restore.sql`, runbook |
| Admin shell | Done: overview, users and roles, audit log |

## Test results (2026-12-16)

| Suite | Result |
| --- | --- |
| Unit (`npm run test:unit`) | 28 passed |
| Database (`npm run test:db`) | 173 passed |
| Integration against local Supabase (`npm run test:integration`) | 6 passed |
| Browser flow (`npm run test:e2e`): sign-up, confirmation, MFA enrolment, admin, role grant, audit log, MFA challenge | 13 steps passed, no CSP errors |
| Lint, type check, production build | Pass |
| `npm audit --omit=dev` | 0 vulnerabilities |

## Decisions applied

From the proposal's first nine decisions, approved as written:

- Personal project mode: free tiers only; no AI keys needed. ORION is paused until you have keys.
- MVP roles: learner, reviewer, admin, super admin.
- Age: sign-up requires confirming 18+.
- Data location: no requirement given; region is chosen when you create the Supabase projects.
- Hosting: Vercel Hobby and Supabase Free.

## Not done in Phase 2 (and why)

- **Hosted staging and production**: needs your Supabase and Vercel accounts; steps are in the runbook.
- **Branch protection on `main`**: a GitHub setting you turn on (Settings > Branches > add rule for
  `main`, require the CI checks). It could not be set from here.
- **Pilot-only items** (privacy notice legal review, retention periods, breach response plan, Data
  Protection Commission registration, custom SMTP): required before anyone other than you signs in.
  The privacy notice in the app is marked as a draft.
- **Error monitoring (Sentry)**: free tier planned; added when the app is deployed.
- **Unverified assumption**: TOTP MFA is believed to be free on Supabase's hosted Free plan (phone
  MFA is the paid add-on). Confirm the TOTP toggle is available when you create the project.
