# 006 — Database and upload: tasks

## T1 — db package: schema, migrations, save functions

- [x] **Requirements:** REQ-DB-001, -002, REQ-UP-004, -005, REQ-ENV-010, NFR-DB-001, -002

## T2 — Dashboard app with upload route handlers

- [x] **Requirements:** REQ-UP-001, -002, -003, NFR-DB-001

## T3 — `rbench upload`, CI Postgres, README

- [x] **Requirements:** REQ-UP-006, NFR-DB-001

## T4 — Close the feature

- [x] **Work:** known shortcuts, PR, merge when CI is green.

## Known shortcuts

Collected with `ponytail-debt` on 2026-12-11: no new `ponytail:` markers in 006.

- The whole upload is held in memory (≤ 10 MB compressed, ≤ 100 MB decompressed). **Ceiling:** a thesis result is
  ~8 MB of JSON. **Upgrade:** stream-parse if results grow past the limits.
- The aggregates view is refreshed in full after every upload. **Ceiling:** fine for tens of experiments.
  **Upgrade:** incremental aggregates if uploads become frequent.

Verified end to end on 2026-12-11: local Postgres 18.7, dashboard `next start`, `pnpm upload` of two smoke results
and one build-stats file (201), duplicate (409), wrong token (401); `run_aggregates` filled.
