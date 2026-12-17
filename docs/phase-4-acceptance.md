# Phase 4 acceptance checklist (first Network course)

| Check | How it is verified | Result |
| --- | --- | --- |
| Subnetting maths (network, broadcast, hosts, masks, /31, /32, RFC 1918) | `subnet.test.ts` | pass |
| Practice generator covers six question types, answers check against themselves | `subnet.test.ts` | pass |
| Course content valid: 8 lessons, 40 questions, every lesson parses cleanly and cites RFCs | `content.test.ts` | pass |
| Lesson worked examples and quiz answers agree with the calculator | `content.test.ts` | pass |
| Only approved lessons from usable sources are visible | `learning.test.ts`, browser test | pass |
| Quiz answers never sent before submission; scoring in the database | `learning.test.ts` | pass |
| Pass at 80% completes the lesson; manual completion refused when a quiz exists | `learning.test.ts`, browser test | pass |
| Changing a question clears the quiz approval | `learning.test.ts` | pass |
| Attempts and lab results private to each learner; rate limits | `learning.test.ts` | pass |
| Learners cannot import courses, read answers or approve quizzes | `access-matrix.test.ts` | pass |
| Import, re-import (unchanged skipped), review, approve, learn, lab, dashboard | `e2e/course-flow.mjs` | pass |

## Still to do
- Review and approve the 8 lessons and their quizzes (owner).
- Apply `20261218000100_learning.sql` to the hosted Supabase project after Phase 3's migration.
- Topology simulations and the Engineering Passport are the next phases.
