# NEXUS 26 visual design

A dark "engineering lab" theme. The site is dark only (`color-scheme: dark`).

## Tokens

Defined once in `src/app/globals.css` and exposed to Tailwind as colours (`bg-surface`, `text-muted`, …).

| Token | Value | Use |
| --- | --- | --- |
| `background` | `#070b14` | Page. Deep navy rather than neutral black. |
| `surface` / `surface-2` | `#0d1424` / `#121b30` | Panels, and raised or selected items inside them. |
| `foreground` | `#e4eaf5` | Body text. |
| `muted` | `#94a3bd` | Secondary text (7.2:1 on `surface`). |
| `line` / `line-strong` | `#1e2a42` / `#2d3c5c` | Dividers and panel borders (decorative). |
| `control` | `#566a92` | Form control borders: at least 3:1 against the page (WCAG 1.4.11). |
| `accent` | `#42d4ee` | Signal cyan: primary actions, links, focus rings, network bits. |
| `signal` | `#f4b64a` | Signal amber: "in progress", staff area, host bits. |
| `ok` / `danger` | `#52e0a3` / `#ff8080` | Results and errors. |

All text colours meet WCAG AA (most AAA) on `background`, `surface` and `surface-2`.

## Type

IBM Plex Sans for everything, IBM Plex Mono for real technical data (addresses, prefixes, bit
patterns, permission names, code). Both are self-hosted by `next/font` at build time, so the
Content Security Policy (`font-src 'self'`) is unchanged and browsers never contact Google.

## Components

- `.panel`: the standard container (border, faint top highlight, no drop shadow).
- `.btn` with `.btn-primary`, `.btn-ghost`, `.btn-sm`.
- `.chip` and `.led`: small status labels and port-style status lights.
- `.link`: inline links.
- `NavLink` (`src/components/nav-link.tsx`): sets `aria-current="page"` and the active style.
- Inputs, selects and textareas are styled globally in the base layer.

## Rules

- Every interactive element shows a visible focus ring in `accent`.
- Motion is limited to the home page's packet trace and the status light pulse, and is switched
  off under `prefers-reduced-motion` (the trace then shows every hop at once).
- Colour is never the only signal: statuses also have text, and the subnet bit strip has a
  screen-reader summary.

## Screenshots

`docs/design/screenshots/` shows each main page. Signed-in pages were rendered locally with sample
data (a stub in place of the Supabase client, not committed), because a local Supabase stack could
not be started in the environment where the redesign was built.
