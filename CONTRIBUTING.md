# Coding standards and workflow

## Workflow

1. Branch from `main`; one topic per branch.
2. Open a pull request. CI must pass: lint, type check, unit tests, database permission tests,
   build, secret scan and dependency scan.
3. Schema changes go in a new file in `supabase/migrations/` (never edit an applied migration),
   with tests in `supabase/tests/db/`. Apply to staging before production.

## Code

- TypeScript strict mode. No `any` unless commented with a reason.
- **Modules**: code lives in `src/modules/<name>/`. Other code imports a module only through its
  `index.ts` (server code) or its documented client-safe files (`schemas.ts`, `permissions.ts`).
  A module never queries another module's tables.
- **Pages are thin**: `src/app` renders and calls module functions; logic lives in modules.
- **Validate every input** with Zod at the server boundary (server actions, route handlers).
- **Authorise on the server** for every page and action (`requireUser`, `requirePermission`), and
  again in the database (row-level security and permission checks in SQL functions). Hiding a
  button is never security.
- **Database access** goes through functions in the `public` schema. Module tables are not exposed
  through the Data API. Every new table enables row-level security in the same migration.
- **Secrets**: never in code, tests, fixtures or logs. The app uses only the public Supabase URL and
  publishable key. A server secret, when a later phase needs one, lives in a `server-only` module and
  in the hosting provider's environment settings.
- **Errors shown to users** are plain and do not reveal whether an account exists.
- **Accessibility**: labelled inputs, visible focus, errors linked with `aria-describedby`,
  keyboard-usable controls, respect `prefers-reduced-motion`.

## Tests

- Every permission change updates `src/modules/identity/access-matrix.ts`; the database tests run
  every principal × action cell and fail on any gap.
- Bug fixes come with a test that fails before the fix.
