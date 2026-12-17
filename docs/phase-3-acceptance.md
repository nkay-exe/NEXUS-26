# Phase 3 acceptance checklist (Knowledge Core)

| Check | How it is verified | Result |
| --- | --- | --- |
| Source register with licence, risk tier, allowed uses, re-check date | `knowledge.test.ts`, browser test | pass |
| Upload Markdown/text, parse into heading chunks, quality checks | `parse.test.ts`, browser test | pass |
| Five states, no skipping, one approved version per document | `knowledge.test.ts` | pass |
| Approval rules: single human (official/open); second person or 48 h re-read (own) | `knowledge.test.ts` | pass |
| Withdrawn or expired sources drop out of search | `knowledge.test.ts` | pass |
| Unapproved text never appears in search, for any role | `access-matrix.test.ts` | pass |
| Approved chunks cannot be edited | `knowledge.test.ts` | pass |
| Learners can search; only staff can read drafts; only admins manage sources | `access-matrix.test.ts` | pass |
| Eval questions and hit@k runs | `knowledge.test.ts`, browser test | pass |
| Approvals and source changes in the audit log | `knowledge.test.ts`, browser test | pass |
| No CSP or page errors in the staff pages | `e2e/knowledge-flow.mjs` | pass |

## Not in this phase
- Embeddings and hybrid search (needs the Voyage key; ORION is paused).
- PDF uploads.
- Real sources and the 50 evaluation questions (needs the first course content, chosen by the owner).
- Applying `20261217000100_knowledge_core.sql` to the hosted Supabase project.
