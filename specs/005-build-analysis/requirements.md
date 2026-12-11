# 005 — Build analysis: requirements

Adds the "build" side of the comparison (master prompt: JS size per route and number of client components), so the
thesis can relate load metrics to what each strategy ships to the browser.

Approval: written on 2026-12-11 under the owner's instruction to proceed without approval gates; decisions are logged in
[design.md](design.md#implementation-decisions).

## Functional requirements

- **REQ-BLD-001** THE SYSTEM SHALL provide `pnpm bench build-stats`, which builds and starts the Docker environment and
  writes `results/<UTC timestamp>-build-stats.json`, never overwriting an existing file.
- **REQ-BLD-002** THE SYSTEM SHALL record, for every strategy and page (list page 1, product 1): the number of JavaScript
  files the browser downloads during a cold, unthrottled load until content-ready, their total transferred (compressed)
  bytes and their total decoded bytes.
- **REQ-BLD-003** THE SYSTEM SHALL record, for every strategy and page, the client components (`"use client"` exports) the
  server-rendered page references in its RSC payload, split into project components and framework/library components.
- **REQ-BLD-004** THE SYSTEM SHALL record the same environment metadata as a measurement result (commit, dirty flag,
  containers, host, versions) and validate the file against a shared Zod schema.
- **REQ-BLD-005** THE SYSTEM SHALL print a summary table (strategy × page: JS files, transferred KiB, decoded KiB,
  project client modules).

## Non-functional requirements

- **NFR-BLD-001** No new dependencies. Pure parsing and summarising code has unit tests.
- **NFR-BLD-002** JS sizes are measured on the same Docker production build that is measured for performance.

## Out of scope

- Server bundle sizes, per-chunk attribution, historical comparison of builds.
