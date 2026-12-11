# 007 — Dashboard: requirements

The public, read-only face of renderbench: it shows experiments and build statistics stored by 006. Master prompt:
"experiments list, heatmap strategy × network profile, box plots of distributions, comparison of two experiments, JS
size and client components per strategy. Public, read-only. Fast, accessible and visually polished — the portfolio
showcase."

Approval: written on 2026-12-11 under the owner's instruction to proceed without approval gates; decisions are logged in
[design.md](design.md#implementation-decisions).

## Functional requirements

- **REQ-DASH-001** THE SYSTEM SHALL list uploaded experiments, newest first, with name, start date, number of
  combinations, number of measurements, number of failed measurements and a warning when the run came from a dirty
  working tree or was interrupted.
- **REQ-DASH-002** THE SYSTEM SHALL show one experiment with its configuration and environment (CPU, Docker, Chromium,
  commit) and let the reader choose the page, metric, CPU slowdown, latency and cache mode; the choice lives in the URL.
- **REQ-DASH-003** THE SYSTEM SHALL show, for the chosen condition, a heatmap strategy × network profile of the median,
  coloured relative to the fastest strategy in each network profile, with the absolute median written in each cell.
- **REQ-DASH-004** THE SYSTEM SHALL show, for the chosen condition, box plots of the distribution per strategy, one
  panel per network profile (Tukey whiskers, outliers as points, n per box).
- **REQ-DASH-005** THE SYSTEM SHALL compare two experiments: for every combination present in both, the medians, their
  relative difference, the Mann–Whitney p-value with Holm correction over all compared combinations, and Cliff's delta.
- **REQ-DASH-006** THE SYSTEM SHALL show the latest build statistics: JS transferred per strategy route as a bar chart,
  and the project client components per route.
- **REQ-DASH-007** WHEN the database holds no experiments or no build statistics THE SYSTEM SHALL show an empty state
  that says how to upload them; WHEN an experiment id is unknown or malformed THE SYSTEM SHALL answer 404.

## Non-functional requirements

- **NFR-DASH-001** Accessible: every chart has a text alternative and a table view with the same numbers; keyboard and
  screen-reader usable; colour never carries meaning alone; WCAG 2.2 AA contrast; light and dark themes.
- **NFR-DASH-002** Fast: pages are server-rendered HTML with inline SVG; no client JavaScript of our own and no chart
  library.
- **NFR-DASH-003** Read-only: no page writes to the database; query parameters are validated against the experiment's
  configuration before use.
- **NFR-DASH-004** An e2e smoke test in CI loads every page against a database filled by the CI smoke run.

## Out of scope

- Authentication, editing or deleting data, live updates, image export of charts, a hosted deployment (needs the
  owner's accounts; documented in the README).
