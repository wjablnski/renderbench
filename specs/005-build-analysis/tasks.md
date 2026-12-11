# 005 — Build analysis: tasks

Implements [design.md](design.md) on `feat/005-build-analysis`.

## T1 — Schema and client-module extraction

- [x] **Requirements:** REQ-BLD-003, -004, NFR-BLD-001
- **Work:** `BuildStatsSchema` in core; `client-modules.ts` with a unit test on a sample manifest.

## T2 — Browser JS measurement, `rbench build-stats`, launcher

- [x] **Requirements:** REQ-BLD-001, -002, -005, NFR-BLD-002
- **Work:** runner function measuring JS resources; CLI command; `pnpm bench build-stats`; README.
- **Done when:** a real `build-stats` file is produced through Docker.

## T3 — Close the feature

- [x] **Work:** known shortcuts, PR, merge when CI is green.

## Known shortcuts

Collected with `ponytail-debt` on 2026-12-11: no new `ponytail:` markers in 005.

- The RSC payload parser relies on Next.js's current inline format (`self.__next_f.push([1, "…"])`, rows `id:I[…]`).
  **Ceiling:** Next.js 16.5 (pinned). **Upgrade:** re-check the format when Next.js is upgraded; a failed parse shows up
  as an empty component list.
