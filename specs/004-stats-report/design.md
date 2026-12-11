# 004 — Statistics and report: design

Implements [requirements.md](requirements.md).

## Files

```
packages/core/src/stats.ts          quantile, median, iqr, bootstrapMedianCi, kruskalWallis, mannWhitneyU, holm,
                                    cliffsDelta (+ normal and chi-square tail functions)
packages/core/src/stats.test.ts     checks against SciPy reference values
packages/core/scripts/reference-stats.py   produces those values (run in a pinned python image)
packages/cli/src/report/analyse.ts  result → conditions → per-strategy summaries and tests (pure)
packages/cli/src/report/render.ts   blocks → Markdown and HTML
packages/cli/src/report/csv.ts      measurements → CSV
packages/cli/src/report/index.ts    `rbench report`
```

## Statistics (constitution §3)

| Statistic                    | Method                                                                                                                  |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Quantiles (median, p75, IQR) | linear interpolation between order statistics (R type 7, NumPy default)                                                 |
| CI of the median             | percentile bootstrap, 10 000 resamples, PRNG `mulberry32` seeded from the experiment seed                               |
| Kruskal–Wallis               | H with tie correction, p from the χ² distribution with k − 1 degrees of freedom (as `scipy.stats.kruskal`)              |
| Mann–Whitney U               | two-sided, normal approximation with tie and continuity correction (as `scipy.stats.mannwhitneyu(method="asymptotic")`) |
| Multiple comparisons         | Holm step-down over all pairs of one metric in one condition                                                            |
| Effect size                  | Cliff's delta; magnitude: negligible < 0.147 ≤ small < 0.33 ≤ medium < 0.474 ≤ large (Romano et al. 2006)               |

The normal tail uses `erfc` (Numerical Recipes Chebyshev approximation, relative error < 1.2e-7); the χ² tail uses the
regularized upper incomplete gamma function (series / continued fraction). Exact Mann–Whitney p-values for tiny samples
are out of scope: research runs have n = 30.

## Report layout

1. Experiment: name, seed, period, measurements and failures, interruptions, dirty warning.
2. Environment: commit, versions, containers (CPU set, memory), host, CPU calibration.
3. How to read this report (plain language).
4. Per condition (sorted by dimension order), per metric with data: a table of strategies (n, failed, median, 95 % CI,
   p75, IQR) followed by Kruskal–Wallis and a pairwise table (A vs B, Holm p, Cliff's delta, magnitude, which is faster).

Values: milliseconds with 0 decimals for time metrics, 3 decimals for CLS. p-values: 3 significant digits, `< 0.001`
below that.

## Implementation decisions

| #   | Decision                                                                                                                                             |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | A pair is "significant" when the Holm-adjusted p < 0.05; the report always prints delta and magnitude next to it.                                    |
| D2  | Bootstrap seed = experiment seed + a stable index of (condition, metric, strategy), so reports are reproducible and samples get independent streams. |
| D3  | Metrics with fewer than 2 strategies having n ≥ 2 get only the descriptive table.                                                                    |
| D4  | Output directory defaults to `<result without .json>-report/`; creating it fails if it already exists (REQ-REP-008).                                 |
| D5  | HTML uses inline CSS only, system fonts, dark-on-light text with contrast ≥ 7:1.                                                                     |
| D6  | `rbench report` runs on the host (`pnpm report`), no Docker needed: it only reads a JSON file.                                                       |
| D7  | Verified visually: the HTML report rendered in Chrome from a 30-repetition fixture.                                                                  |
