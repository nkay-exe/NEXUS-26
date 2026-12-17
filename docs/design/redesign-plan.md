# Redesign: audit and implementation plan

The brief asks for a premium, dark-first learning product with a distinct identity. This file
records what exists today (stage 1) and how the redesign is built on top of it without breaking it.
The brief's product name "U-Life Universal" is read as NEXUS 26.

## 1. Audit

### Stack
- Next.js 16 App Router, React 19, TypeScript strict. Every page renders per request (CSP nonce).
- Styling: Tailwind CSS 4 with tokens in `src/app/globals.css` (`@theme inline`). No component
  library. Fonts via `next/font` (self-hosted, so `font-src 'self'` holds).
- Markdown lessons rendered by `react-markdown` + `remark-gfm` (raw HTML disabled).
- No 3D or animation library. None is needed (see stage 7).

### Supabase integration (must not change)
- `src/lib/supabase/server.ts`: one server client per request, cookie session.
- `src/lib/supabase/proxy.ts` (run by `src/proxy.ts`): refreshes the session, sets the CSP, sends
  signed-out visitors away from `/dashboard`, `/account`, `/admin`, `/courses`, `/labs`.
- All data goes through SQL functions in `public` (`supabase.rpc`), checked by row-level security
  and permission checks in SQL. Pages call module functions only (`src/modules/*`).
- Auth flows: e-mail + password sign-up with confirmation (`/auth/confirm`), password reset,
  Google/GitHub/Apple sign-in (`/auth/oauth` → `/auth/callback` → `/auth/welcome` onboarding),
  TOTP MFA for staff (`/auth/mfa`), sign-out server action.

### Routes
Public: `/`, `/login`, `/signup`, `/forgot-password`, `/privacy`, `/terms`, `/auth/*`.
Learner: `/dashboard`, `/courses`, `/courses/[course]`, `/courses/[course]/[lesson]`,
`/labs/subnetting`, `/account`, `/account/password`.
Staff (MFA): `/admin`, `/admin/users`, `/admin/audit`, `/admin/courses`, `/admin/knowledge/*`.

### Real data available to the interface
| Source | Fields |
| --- | --- |
| `listCourses()` | slug, title, summary, pathway, level, lessons, completed |
| `getCourse(slug)` | modules → lessons: slug, title, minutes, lab, has_quiz, completed |
| `getLesson(course, lesson)` | text (Markdown), minutes, lab, quiz, best score, previous/next |
| `getLabStats('subnetting')` | per question type: attempts, correct |
| Tables with timestamps | `learning.lesson_progress.completed_at`, `learning.quiz_attempts.created_at`, `learning.lab_results.created_at` |

Not available: images, lesson descriptions separate from the text, view history, ratings,
popularity, achievements. The redesign must not invent any of these.

### Behaviour that must be preserved
Every form, server action and redirect above; quiz scoring on the server; the lab's server-side
answer check; staff-only rendering; e2e selectors in `e2e/*.mjs` (link and button names, status
texts, `main li` count on the course outline).

## 2. Plan by stage

1. **Audit** (this file).
2. **Design system**: palette from the brief (background `#080B12`, surfaces `#101522` / `#171E2B`,
   electric blue `#6485FF`, violet `#9B72FF`, cyan `#48D9E8`, text `#F5F7FF` / `#A0A9BC`, translucent
   white borders). Geist + Geist Mono. Shared pieces: buttons, panels, section headers, lesson
   cards with generated cover art, carousels, mobile menu.
3. **Home and navigation**: cinematic hero with a 3D knowledge-network scene, real course rows,
   pathways, how learning works. Mobile menu instead of a scrolling nav.
4. **Dashboard and discovery**: welcome, progress overview, continue learning (the real next
   lesson), lesson rows by module, lab accuracy, and an activity chart from a new read-only SQL
   function over the user's own progress, quiz and lab timestamps.
5. **Lessons**: reading layout with a contents sidebar, reading progress, better quiz and
   completion interactions. Coordinated with the lesson-content rewrite (Markdown in, same props).
6. **Auth screens**: split layout with a brand panel; forms, actions and providers unchanged.
7. **3D and motion**: one hero scene (canvas, no library), card hover depth, reveal on the trace.
   All off under `prefers-reduced-motion`; the scene pauses when off screen.
8. **Responsive, accessible, fast**: WCAG AA contrast, visible focus, keyboard paths, no layout
   shift, no new runtime dependencies.
9. **Test**: lint, types, unit and database tests, build, CSP-clean browser run of every route,
   e2e selector check, screenshots.

## Lesson cover art
There are no lesson images. Each lesson gets a cover drawn in SVG from its topic (for example
stacked layers for the layered model, a bit grid for subnetting). The art is decoration only: it
carries no information that is not already in the lesson's title.
