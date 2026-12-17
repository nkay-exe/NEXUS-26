# 5. Knowledge Core: reviewed sources, keyword search first

Date: 2026-12-17 · Status: accepted

## Context
ORION (the tutor) and the courses may only use material that a person has checked and that we are
allowed to use. ORION is paused until API keys exist, so nothing here may need a Claude or Voyage key.

## Decision
- Every document comes from a registered **source** with a licence type, a risk tier
  (`official`, `open`, `own`), allowed uses and a licence re-check date (default 12 months).
  Third-party sources need a licence URL; own content must be in the `own` tier.
- Each upload is a new **document version** that moves through five states:
  `submitted → processed → reviewed → approved → retired`. States cannot be skipped. Only one
  version of a document is approved at a time; approving a new one retires the old one.
- Approval rules depend on the risk tier: official and open sources need one human approval.
  Own content needs a second person, or the same person re-reading it at least 48 hours after review.
- Chunks are cut by heading, up to about 800 words. Code blocks, tables and lists are never split.
  Automatic checks (unclosed code block, table column mismatch, oversized or tiny chunks, duplicates,
  no headings) are shown to the reviewer. Chunks of reviewed, approved or retired versions cannot change.
- Search returns only approved chunks from usable sources (not withdrawn, licence not expired,
  `orion_answers` in allowed uses). It is **keyword search** (Postgres full-text, OR query ranked by
  `ts_rank_cd`). Embeddings and hybrid search are added when the Voyage key exists.
- Retrieval quality is measured with eval questions (hit@k by expected document and phrase).
- Every state change and source change is written to the audit log.

## Consequences
- Search quality is lower than hybrid search until embeddings arrive; the eval page will show by how much.
- Only Markdown and plain text uploads for now. PDF parsing is deferred.
- The 50 eval questions in the proposal need real course content; they are added with the first sources.
