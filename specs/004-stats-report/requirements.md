# 004 — Statistics and report: requirements

Turns a result file from 003 into numbers a thesis can cite: descriptive statistics, tests of differences between
strategies with effect sizes (constitution §3), a readable report and a raw CSV export.

Approval: written on 2026-12-11 under the owner's instruction to proceed without approval gates; decisions are logged in
[design.md](design.md#implementation-decisions).

## Terms

- **Condition** — one combination without its strategy: page × network profile × CPU slowdown × API latency × cache mode.
  Strategies are compared within a condition.
- **Sample** — the non-null values of one metric for one strategy in one condition (failed measurements excluded).

## User stories

- **US-1** As a researcher, I want one command that turns a result file into a report, so that I can read the outcome
  of a series without writing analysis code.
- **US-2** As a researcher, I want to know whether strategies really differ and by how much, so that the thesis states
  differences that are both significant and meaningful.
- **US-3** As a researcher, I want the raw measurements as CSV, so that every number can be re-derived in R, Python or a
  spreadsheet.

## Functional requirements

- **REQ-REP-001** THE SYSTEM SHALL provide `rbench report <result file> [--out <directory>]`, which writes
  `report.md`, `report.html` and `measurements.csv` to the output directory (default: a directory next to the result
  file named after it).
- **REQ-REP-002** WHEN the result file is not valid against the result schema THE SYSTEM SHALL report every problem and
  exit non-zero without writing anything.
- **REQ-REP-003** THE SYSTEM SHALL compute per metric, condition and strategy: n, number of failed measurements, median,
  p75, IQR and a bootstrap 95 % confidence interval of the median.
- **REQ-REP-004** WHEN a condition has at least two strategies with n ≥ 2 THE SYSTEM SHALL compute a Kruskal–Wallis test
  across strategies and, for every pair of strategies, a two-sided Mann–Whitney U test with Holm-corrected p-values and
  Cliff's delta with its magnitude label.
- **REQ-REP-005** THE SYSTEM SHALL report the experiment's configuration, seed, period, interruptions, environment and a
  warning when the working tree was dirty.
- **REQ-REP-006** THE SYSTEM SHALL include a short plain-language explanation of how to read every statistic.
- **REQ-REP-007** THE SYSTEM SHALL export one CSV row per measurement with the combination, round, position, start time,
  duration, every metric (empty when missing) and the failure message, quoted per RFC 4180.
- **REQ-REP-008** THE SYSTEM SHALL never overwrite existing report files.

## Non-functional requirements

- **NFR-REP-001** Statistical functions SHALL live in `packages/core` and be unit-tested against reference values computed
  with SciPy (constitution §3.4); the script that produced them SHALL be committed.
- **NFR-REP-002** The bootstrap SHALL be seeded, so the same result file always produces the same report.
- **NFR-REP-003** No new runtime dependencies (Markdown and HTML are generated directly).
- **NFR-REP-004** The HTML report SHALL be a single self-contained file meeting WCAG 2.2 AA for its content (semantic
  headings, table captions and header cells, sufficient contrast).

## Out of scope

- Charts (dashboard, feature 007), database upload (006), comparing several result files.
