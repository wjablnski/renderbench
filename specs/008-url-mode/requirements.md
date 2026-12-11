# 008 — Generic URL mode: requirements

Master prompt: "a generic mode: a list of arbitrary URLs instead of strategies, so the tool is useful to others."

Approval: written on 2026-12-11 under the owner's instruction to proceed without approval gates; decisions are logged in
[design.md](design.md#implementation-decisions).

## Functional requirements

- **REQ-URL-001** THE SYSTEM SHALL provide `rbench urls <url>... [--network <profile>]... [--cpu <slowdown>]...
  [--cache cold|warm]... [--repetitions <n>] [--warmup <n>] [--seed <n>] [--name <name>]`, measuring every URL under
  every combination of the given conditions (defaults: `none`, `1`, `cold`, 5 repetitions, 1 warm-up round).
- **REQ-URL-002** THE SYSTEM SHALL apply the same methodology as experiments: warm-up rounds, a seeded random order per
  round, a fresh browser context per measurement, CDP network and CPU throttling, a warm-cache priming load, the same
  web-vitals instrumentation and the same 60 s budget.
- **REQ-URL-003** THE SYSTEM SHALL treat a page as loaded when the `load` event fired, the response was 2xx and a first
  LCP candidate was reported, plus a fixed settle time; INP is not measured (no scripted interaction on unknown pages).
- **REQ-URL-004** THE SYSTEM SHALL accept only `http:` and `https:` URLs and reject invalid arguments with a usage
  message and exit code 1.
- **REQ-URL-005** THE SYSTEM SHALL write `results/<stamp>-<name>.json` (never overwriting, validated by a Zod schema with
  `kind: "urls"`) and print, per URL and condition, n, failures and the median and IQR of LCP, FCP, TTFB and CLS.

## Non-functional requirements

- **NFR-URL-001** No new dependencies; the measurement code is shared with experiments, not copied.

## Out of scope

- Resume, reports, upload and dashboard views for URL results; Docker host metadata (URL mode runs wherever it is
  started: on the host or with `docker compose run --rm --no-deps runner urls ...`).
