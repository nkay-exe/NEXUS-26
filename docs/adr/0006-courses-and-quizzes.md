# 6. Courses go through the Knowledge Core; quizzes need their own approval

Date: 2026-12-18 · Status: accepted

## Context
Course lessons must meet the same bar as tutor material: human-checked and licensed. The owner chose
original lessons checked against the IETF standards (RFCs) for the first Network course.

## Decision
- Course content lives in the repository (`content/courses/<slug>/`): a `course.json` manifest with
  modules, lessons and quizzes, and one Markdown file per lesson.
- Staff import a course from `/admin/courses`. Each new or changed lesson becomes a new document version
  in the Knowledge Core under an own-content source ("NEXUS 26 original lessons"), so it goes through the
  normal review and approval (second person, or a re-read 48 hours after review). Unchanged lessons are
  skipped by content hash.
- Lesson text is stored only in the Knowledge Core. A lesson is visible to learners while its document
  has an approved version from a source that is not withdrawn, not expired and allows `learning_content`.
- Quizzes are approved separately on `/admin/courses`. Any change to a question clears the approval.
  Correct answers never reach the browser before the learner submits; scoring happens in the database.
- Passing a quiz (80% or more) completes the lesson. Lessons without an approved quiz are completed by hand.
- The subnetting lab generates problems from a seed. The browser shows the problem; the server rebuilds it
  from the seed to check the answer and records the result for the learner's own statistics.

## Consequences
- With one person on the team, every own-content lesson waits 48 hours between review and approval.
  A second reviewer removes that wait.
- Lesson changes are made in the repository and imported, so the history of content is in git as well as
  in the Knowledge Core.
