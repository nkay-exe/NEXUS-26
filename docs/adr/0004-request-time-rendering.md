# 4. Request-time rendering for now (Cache Components off)

Date: 2026-12-16 · Status: accepted

## Context
Next.js 16 scaffolds with Cache Components and partial prefetching on. Every page in Phase 2 reads
the session, and the Content-Security-Policy uses a per-request nonce, which requires dynamic
rendering.

## Decision
Turn `cacheComponents` and `partialPrefetching` off and render pages per request. Revisit in Phase 4,
when public lesson pages could benefit from caching and the 300 KB lesson-page target applies.

## Consequences
Simpler, correct auth and CSP handling now; less caching than possible later.
