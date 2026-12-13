# 011 — Descriptive dashboard: requirements

Owner's request (2026-12-13): the charts are not descriptive enough; check how render times are measured and presented
in other studies and tools, and apply that to the dashboard.

## What established tools show (research, 2026-12-13)

- **Thresholds and ratings.** PageSpeed Insights and CrUX rate each metric as Good / Needs improvement / Poor (green,
  amber, red) at the 75th percentile, using web.dev limits: LCP 2.5 s / 4 s, INP 200 / 500 ms, CLS 0.1 / 0.25,
  FCP 1.8 / 3 s, TTFB 0.8 / 1.8 s; Lighthouse lab bands for TBT 200 / 600 ms. Sources: web.dev "Defining the Core Web
  Vitals thresholds", web.dev TTFB and FCP articles, Chrome "CrUX on PageSpeed Insights".
- **Loading timeline.** WebPageTest and DebugBear show a load as a filmstrip and waterfall: when the server answered,
  when anything was painted, when the main content was painted, and long tasks as blocked time.
- **Explanation by strategy.** web.dev "Rendering on the Web" explains each metric through rendering strategies: static
  output gives a fast TTFB, server rendering a fast FCP and low TBT, client rendering a late LCP and high TBT.

## Requirements

- **REQ-DD-001** The experiment page SHALL explain the selected metric: what it measures, why it differs between
  strategies, and its Good / Poor limits with their source.
- **REQ-DD-002** The page SHALL state its findings in plain language per network profile: the fastest strategy, how much
  slower the others are, effect size and Holm-corrected significance, the Kruskal–Wallis result, and a warning when the
  number of repetitions gives the tests little power.
- **REQ-DD-003** Heatmap cells SHALL carry a rating of the 75th percentile (icon + label, never colour alone).
- **REQ-DD-004** The page SHALL show loading milestones per strategy (TTFB → FCP → LCP as stacked phases, plus TBT).
- **REQ-DD-005** Box plots SHALL mark the Good and Poor limits, or state that the whole range is Good.
- **REQ-DD-006** The comparison table SHALL give a verdict in words (B faster / B slower / no significant difference).

## Implementation decisions

| #   | Decision                                                                                                                                                                  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Ratings use the 75th percentile (Q3 of the measured runs), as CrUX does; the heatmap number stays the median, the statistic the tests compare.                            |
| D2  | Milestones are medians per metric made monotone (FCP ≥ TTFB, LCP ≥ FCP); the hover text gives the raw medians. No filmstrip: screenshots per load would slow measurement. |
| D3  | Findings list every strategy with its size of difference and effect, including non-significant ones, so a large but untested-at-n=5 gap is not hidden.                    |
| D4  | Phase colours: a three-step ordinal blue ramp, validated with `validate_palette.js --ordinal` in both modes; status colours ≥ 4.5:1 as text.                              |
