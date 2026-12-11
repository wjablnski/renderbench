# 007 — Dashboard: tasks

## T1 — Data and view logic

- [x] **Requirements:** REQ-DASH-002, -003, -004, -005, NFR-DASH-003
- **Work:** `lib/queries.ts`, `lib/view.ts`, `lib/format.ts`; unit tests for filters, box statistics, heatmap bins and
  comparison rows.
- **Done when:** `pnpm --filter @renderbench/dashboard test` passes.

## T2 — Layout, experiments list, experiment page

- [x] **Requirements:** REQ-DASH-001, -002, -003, -004, -007, NFR-DASH-001, -002
- **Depends on:** T1
- **Work:** tokens and layout, list page, experiment page with filters, heatmap, box plots and table views, 404.
- **Done when:** the pages render the demo experiment locally; screenshots checked in light and dark.

## T3 — Compare and build pages

- [x] **Requirements:** REQ-DASH-005, -006, -007
- **Depends on:** T1
- **Done when:** both pages render local data; screenshots checked.

## T4 — e2e smoke test, CI, README

- [x] **Requirements:** NFR-DASH-004
- **Depends on:** T2, T3
- **Work:** `e2e/smoke.ts`; CI e2e job starts Postgres, uploads the smoke results and build stats, starts the dashboard
  and runs the smoke test; README section with screenshots.
- **Done when:** CI green.

## T5 — Close the feature

- [x] **Work:** known shortcuts, PR, merge when CI is green.

## Known shortcuts

Collected with `ponytail-debt` on 2026-12-11: no new `ponytail:` markers in 007.

- Heatmap bins are ratios to the column's fastest median, so tiny absolute gaps can look large (TTFB 7 ms vs 11 ms is
  1.5×). **Ceiling:** the printed median and the box plots show the real scale. **Upgrade:** colour only differences
  that are significant (Holm-adjusted Mann–Whitney) or above an absolute floor.
- Pages query the database on every request (`force-dynamic`). **Ceiling:** fine for a portfolio's traffic.
  **Upgrade:** cache with tags and revalidate them from the upload route.
- Tooltips are native SVG `<title>` (browser delay, none on touch). **Upgrade:** a small client tooltip if readers ask.
- The e2e smoke test checks HTTP and HTML, not rendering in a browser (design D7). **Upgrade:** Playwright with axe if
  pages gain client JavaScript.

Verified on 2026-12-11: the `demo` experiment (216 loads, 0 failed) and build stats uploaded to local Postgres;
`pnpm --filter @renderbench/dashboard e2e` passed; screenshots checked in light and dark.
