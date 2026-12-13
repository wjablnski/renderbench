# 013 — Thesis series in parts: requirements

Owner's request (2026-12-13): the computer cannot run the benchmark for days; split the experiments so one can be run,
then another, and the rest the next day.

- **REQ-TP-001** The thesis series SHALL be measurable in parts of a few hours each.
- **REQ-TP-002** Every part SHALL contain all strategies and both pages, so strategies are compared within one session.
- **REQ-TP-003** The parts together SHALL be exactly the full thesis design, without gaps or overlaps (tested).
- **REQ-TP-004** `pnpm experiment <directory>` SHALL list each part as done / started / to do and run the first one that
  is not done; a started part resumes as before (010).

## Decisions

- **D1 — split by conditions, not by strategy.** The owner suggested e.g. SSR first, then the others. Strategies are what
  the thesis compares; measuring them on different days would mix day-to-day drift of the machine (temperature,
  background load) into every strategy difference. Splitting by conditions keeps each strategy comparison inside one
  session with the seeded shuffle of feature 003; only comparisons between conditions span sessions, and the
  Methodology page says so.
- **D2 — part sizes from measured load times.** From the abandoned 2026-12-11 run (4444 loads): mean load 1.6 s
  (none), 2.0 s (Fast 4G), 9.2 s (Slow 3G), about the same at CPU 1× and 4×. None and Fast 4G are one part each with
  both CPU slowdowns (~3 h, ~3.5 h); Slow 3G is split by CPU slowdown and cache mode into four parts of ~4 h. Total
  ~23 h.
- **D3 — parts are files** (`experiments/thesis/<n>-<conditions>.ts`) that spread `experiments/thesis.ts` and narrow
  its conditions, so the protocol (repetitions, warm-up, strategies, pages) has one source. Each part is its own
  experiment (own seed, environment and result file) in the report and dashboard.
- **D4** Warm-up rounds run in every part (3 of 33 rounds), as each session starts with cold servers.
