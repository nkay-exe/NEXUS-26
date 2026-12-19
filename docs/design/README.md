# NEXUS 26 visual design

A dark, violet-lit theme built around one idea: **a course is a line, and lessons are stations on it**.
The same metro line appears on the dashboard, in the lesson sidebar and beside the sign-in form.
The site is dark only (`color-scheme: dark`).

## Tokens

Defined once in `src/app/globals.css` (`@theme`) and exposed to Tailwind as colours
(`bg-surface`, `text-muted`, …).

| Token | Value | Use |
| --- | --- | --- |
| `background` | `#0a0812` | Page. A violet-tinted night, not neutral black. |
| `surface` / `surface-2` | `#120f1d` / `#1c1729` | Panels, and raised or selected items inside them. |
| `foreground` | `#f4f1ff` | Body text. |
| `muted` | `#a6a0bd` | Secondary text. |
| `accent` / `accent-strong` | `#a08cff` / `#c4b5fd` | Links, focus rings, passed stations, labels. |
| `magenta` | `#e27bff` | The current station only ("you are here"). |
| `blue`, `cyan` | `#7f9bff`, `#48d9e8` | Line gradient and diagram accents. |
| `signal` | `#f4b64a` | Host bits in the subnet calculator. |
| `ok` / `danger` | `#4ade9a` / red | Results and errors. |

All text colours meet WCAG AA on `background`, `surface` and `surface-2` (checked with axe).

## Type

- **Bricolage Grotesque** for display (page titles, headings), using its optical-size axis.
- **Geist** for body text; **Geist Mono** only for real technical data (addresses, bits, code).
- **Caveat** for the few handwritten margin notes ("you start here") and callout labels.

All are self-hosted by `next/font` at build time, so the Content Security Policy is unchanged.
Lesson body text is 19px with a 1.75 line height and a 44rem measure.

## Components

- `.panel`, `.btn` (`.btn-primary`, `.btn-ghost`, `.btn-sm`), `.chip`, `.link`.
- `SiteNav`: floating pill nav, opaque enough to read over content.
- `CourseLine`: a course as a station line (done / next / open). Used on the dashboard.
- `SectionNav`: the lesson sidebar as a vertical line with scroll-spy (`aria-current="location"`).
- `ActivityMap`: a week-by-day heatmap of real activity from `learning_my_activity`, with a
  legend and a "Show as a table" view.
- `AuthShell`: the sign-in, sign-up, reset and MFA layout.
- `CoverArt`, `Sculpture`: lesson art and the home page's iridescent sculpture.

## Rules

- Group with spacing and soft surfaces before reaching for borders.
- No reading text under 12px. One icon family (lucide).
- Every interactive element shows a visible focus ring.
- Motion is limited to the home sculpture, carousels and the section rail, and is switched off
  under `prefers-reduced-motion`.
- Colour is never the only signal: states also have text, and charts have a table view.

## Screenshots

`docs/design/screenshots/` shows the main pages. Signed-in pages were rendered locally with sample
data (a stub in place of the Supabase client, not committed), because a local Supabase stack could
not be started in the environment where the redesign was built.
