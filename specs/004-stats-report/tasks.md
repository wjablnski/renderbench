# 004 — Statistics and report: tasks

Implements [design.md](design.md) on `feat/004-stats-report`. Every task ends with lint, typecheck, test and build clean.

## T1 — Statistical functions

- [x] **Requirements:** REQ-REP-003, -004, NFR-REP-001, -002
- **Work:** `packages/core/src/stats.ts`, reference script, tests.
- **Done when:** every function matches SciPy reference values (relative error ≤ 1e-6 for p-values ≥ 1e-6).

## T2 — Analysis and CSV

- [x] **Requirements:** REQ-REP-003, -004, -007
- **Work:** `analyse.ts`, `csv.ts` with unit tests.

## T3 — Markdown and HTML report, `rbench report`

- [x] **Requirements:** REQ-REP-001, -002, -005, -006, -008, NFR-REP-003, -004
- **Work:** `render.ts`, `report/index.ts`, CLI wiring, root script `pnpm report`, README.
- **Done when:** a report is produced from a real smoke result; invalid input exits 1 and writes nothing.

## T4 — Close the feature

- [x] **Work:** known shortcuts, tick tasks, PR, merge when CI is green.

## Known shortcuts

Collected with `ponytail-debt` on 2026-12-11: no new `ponytail:` markers in 004.

- Mann–Whitney p-values use the normal approximation only; exact p-values for very small samples (n < 8) are not
  computed. **Ceiling:** research runs have n = 30. **Upgrade:** add the exact distribution if small series are analysed.
- The reference script pins SciPy (1.15.3) but not NumPy (2.4.6 was installed); the generator line in
  `stats.reference.json` records both.
