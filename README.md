# NEXUS 26

An engineering learning platform for Network Engineering and Systems & Infrastructure Engineering.
Personal project, built in phases from the approved architecture proposal.

**Status: Phase 4 (first Network course).** Accounts, roles, multi-factor sign-in for staff, the audit log,
the admin shell and the Knowledge Core (source register, upload, parsing, review, approval, keyword
search and retrieval evaluation), the Network Fundamentals course with quizzes, and the subnetting lab
work. The ORION tutor, topology simulations and the Engineering Passport are later phases. ORION is paused until API keys are available; nothing
in this repository needs an AI key.

## Stack

| Layer | Choice |
| --- | --- |
| App | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Database, auth | Supabase (Postgres 17, Supabase Auth with TOTP MFA) |
| Validation | Zod |
| Tests | Vitest (unit, database permission tests, opt-in integration tests) |
| CI | GitHub Actions: lint, type check, tests, build, secret scan, dependency scan |

## Project layout

```
src/
  app/                 Pages and routes (thin: they call modules)
  modules/             Feature modules; import other modules only via their index.ts
    identity/          Users, roles, permissions, auth actions, access matrix
    audit/             Reading the audit log
    admin/             Admin-only data and actions
    knowledge/         Sources, document versions, parsing, review/approval, search, eval
    learning/          Courses, lessons, quizzes, progress, course import
    labs/              Lab logic (subnetting maths and practice problems)
content/courses/       Course manifests and lesson Markdown (imported through the Knowledge Core)
  lib/                 Shared infrastructure (env, Supabase clients, security helpers)
  proxy.ts             Session refresh, CSP nonce, sign-in redirects
supabase/
  migrations/          The only way the schema changes
  tests/db/            Permission and behaviour tests against the migrations (plain Postgres)
  tests/integration/   End-to-end tests against a local Supabase stack (Docker)
  config.jsonc         Local Supabase settings (auth, MFA, rate limits, e-mail templates)
scripts/               Backup, restore and restore verification
docs/                  Decision records, runbooks, Phase 2 acceptance checklist
```

## Run it locally

Requirements: Node 22+, Docker (for the local Supabase stack).

```bash
npm ci
npx supabase start            # local Postgres, Auth, Data API and a test mail inbox
cp .env.example .env.local    # then paste the local URL and publishable key from `npx supabase status`
npm run dev                   # http://localhost:3000
```

Confirmation and reset e-mails go to the local inbox at http://127.0.0.1:54324.

To make yourself super admin locally, sign up, confirm, then run in `psql` (or the Supabase SQL editor):

```sql
insert into identity.user_roles (user_id, role_key)
select id, 'super_admin' from auth.users where email = 'you@example.com';
```

Sign out and in again; you will be asked to set up two-step verification before admin pages open.

## Checks

```bash
npm run lint
npm run typecheck
npm test                       # unit + database permission tests (needs Postgres, see below)
npm run test:integration       # needs `npx supabase start`; set SUPABASE_INTEGRATION=1 and SUPABASE_PUBLISHABLE_KEY
npm run build
npm run test:e2e               # browser flows; needs the local Supabase stack and `npm start` on :3000
```

Database tests create and drop a database called `nexus_test`. They use `TEST_DATABASE_URL`
(default `postgres://postgres:postgres@localhost:5432/postgres`). The local Supabase database works:
`TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres npm run test:db`.

## Deploying

See [docs/runbooks/environments.md](docs/runbooks/environments.md) for creating the staging and
production Supabase projects, the auth settings to copy into each, and Vercel setup. Backups:
[docs/runbooks/backup-and-restore.md](docs/runbooks/backup-and-restore.md).

## Documentation

- [Coding standards and workflow](CONTRIBUTING.md)
- [Security policy](SECURITY.md)
- [Architecture decision records](docs/adr)
- [Phase 2 acceptance checklist](docs/phase-2-acceptance.md)
- [Phase 3 acceptance checklist](docs/phase-3-acceptance.md)
- [Phase 4 acceptance checklist](docs/phase-4-acceptance.md)
- [Social sign-in setup](docs/runbooks/social-sign-in.md)
