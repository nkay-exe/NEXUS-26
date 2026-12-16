# 3. Database access through a small function API

Date: 2026-12-16 · Status: accepted

## Context
Supabase exposes tables in exposed schemas through its Data API, callable from any browser with the
publishable key. A single missing policy would expose data.

## Decision
- Module tables live in non-exposed schemas (`identity`, `audit`). The Data API exposes only
  `public`, which contains functions and no tables (a test enforces this).
- Every function checks permissions itself (`security definer`, fixed empty `search_path`), and
  execute rights are revoked from `anon` (a test enforces this).
- Row-level security is still enabled on every table as a second line of defence (a test enforces
  this), with policies tested for every role.
- `auto_expose_new_tables` is off in local config, so new objects need explicit grants.
- The app never uses the service role key.

## Consequences
Each new data need adds a function. The public API stays small and reviewable.
