# 007 — Dashboard: design

Implements [requirements.md](requirements.md).

## Pages

| Route                                                  | Content                                                                                |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| `/`                                                    | Experiments table (REQ-DASH-001), empty state (REQ-DASH-007)                           |
| `/experiments/[id]?page=&metric=&cpu=&latency=&cache=` | Metadata, filter form (GET), heatmap, box plots, table view (REQ-DASH-002, -003, -004) |
| `/compare?a=&b=&metric=`                               | Two experiment selects (GET form), comparison table (REQ-DASH-005)                     |
| `/build`                                               | Latest build statistics: JS bar chart, client components table (REQ-DASH-006)          |

All pages are React Server Components rendered per request (`dynamic = "force-dynamic"`: the data lives in the database
and the build has no database). Filters are plain `<form method="get">` elements: they work without JavaScript.

## Modules

```
apps/dashboard/lib/queries.ts    read-only Drizzle queries (experiments with counts, one experiment's samples, latest build)
apps/dashboard/lib/view.ts       pure functions: parse/validate filters, box statistics, heatmap bins, comparison rows
apps/dashboard/lib/format.ts     number and date formatting
apps/dashboard/components/       Heatmap, BoxPlots, Bars, Filters, DataTable — inline SVG + HTML tables
apps/dashboard/app/globals.css   tokens (light and dark), layout, chart chrome
apps/dashboard/e2e/smoke.ts      CI smoke test against a running dashboard
```

## Charts (dataviz method)

- **Heatmap** (magnitude on a grid → sequential, one hue). Rows = strategies, columns = network profiles. Colour = the
  median divided by the column's best median, binned: `< 1.1`, `< 1.25`, `< 1.5`, `< 2`, `≥ 2` (× fastest). Each cell
  prints the absolute median, so colour never carries the value alone. A scale legend sits above the grid.
  Ramp, validated with `validate_palette.js --ordinal` (all checks pass):
  light `#84b9f3 #519ced #2370cd #1757ac #0e3d7e` (blue 250/350/500/600/700), dark
  `#1757ac #2370cd #338ced #6aabf1 #b6d5f8` (600/500/400/300/150, brighter = slower on the dark surface). Cell label ink
  per bin is chosen for ≥ 4.5:1 (light: ink, ink, white, white, white; dark: white, white, ink, ink, ink).
- **Box plots** (distribution): one panel per network profile, one horizontal box per strategy (position + label
  identify the strategy, so one series colour — slot 1 blue `#257de0` / dark `#338ced`, validated — and no legend).
  Quartiles with type 7 interpolation (the core `quantile`), Tukey whiskers (furthest point within 1.5 IQR), outliers
  as 8 px dots with a 2 px surface ring, n written at the right. Each panel has its own x-scale starting at 0 (one axis
  per panel; slow-3g would flatten the others).
- **Bars** (JS size): horizontal bars per route, 4 px rounded data end, baseline at 0, value label at the bar end.
- **Hover layer:** every mark carries an SVG `<title>` (native tooltip, read by screen readers) and a CSS hover outline;
  no client JavaScript (NFR-DASH-002).
- **Accessibility:** each `<svg>` has `role="img"` and an `aria-label` summary; a `<details>` table view with the same
  numbers follows every chart; dark mode uses its own validated steps through `prefers-color-scheme`.

## Statistics

Box statistics and comparisons are computed from raw measurement values on the server for the selected condition only
(at most 6 strategies × 3 network profiles), with `quantile`, `mannWhitneyU`, `holm` and `cliffsDelta` from
`@renderbench/core` — the same functions as the report (004), so the numbers agree.

## Implementation decisions

| #   | Decision                                                                                                                                                                                                        |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Server-rendered SVG, no chart library and no client JS: smallest bundle, works without JavaScript, and the charts are few and fixed.                                                                            |
| D2  | Heatmap colour is relative to the column's fastest strategy, not a global scale: the question is "which strategy wins under this network", and absolute values differ by an order of magnitude between columns. |
| D3  | When a column's best median is 0 (CLS), a 0 cell is "fastest" and any other cell falls in the top bin.                                                                                                          |
| D4  | Statistics are computed from raw values in the app, not from the `run_aggregates` view: box plots need whiskers and outliers, tests need samples, and one path keeps the numbers identical to the report.       |
| D5  | Query parameters are validated against the experiment's own configuration; an unknown value falls back to the first configured value instead of an error page.                                                  |
| D6  | The comparison matches combinations by all six dimensions; combinations present in only one experiment are counted and listed as skipped.                                                                       |
| D7  | The e2e smoke test fetches every page over HTTP and checks status and key content; the pages render without JavaScript, so a browser adds nothing to this check.                                                |
| D8  | The build page shows the newest build-stats upload only; older uploads stay in the database.                                                                                                                    |
