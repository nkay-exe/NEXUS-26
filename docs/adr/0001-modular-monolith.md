# 1. Modular monolith on Next.js and Supabase

Date: 2026-12-16 · Status: accepted (approved in the architecture proposal, revision 1)

## Context
One developer, free tiers, and a platform with several feature areas (identity, knowledge, learning,
ORION, assessment, sandbox, passport) that must be testable on their own.

## Decision
One Next.js application and one Supabase Postgres database. Each feature area is a module: a folder
in `src/modules/<name>` with a public `index.ts`, and a Postgres schema of the same name. Modules
call each other only through those interfaces and never read another module's tables.

## Consequences
One deploy and one backup. Module boundaries make it possible to split a module out later (the lab
runners in Phase 8 are the likely candidate). Discipline is needed to keep imports through `index.ts`.
