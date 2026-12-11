# 008 — Generic URL mode: tasks

## T1 — Schemas, shared plan and measurement

- [x] **Requirements:** REQ-URL-002, -003, -005, NFR-URL-001
- **Done when:** unit tests for the URL schema and plan pass; experiment tests unchanged.

## T2 — `rbench urls` and README

- [x] **Requirements:** REQ-URL-001, -004, -005
- **Depends on:** T1
- **Done when:** argument tests pass; a real run against the local test shop writes a valid result.

## T3 — Close the feature

- [x] **Work:** known shortcuts, PR, merge when CI is green.

## Known shortcuts

Collected with `ponytail-debt` on 2026-12-11: one new marker.

- `packages/runner/src/measure.ts` `loadAny`: a fixed 1 s settle after the first LCP candidate. **Ceiling:** a hero
  image that becomes the LCP element more than 1 s after the first candidate is missed. **Upgrade:** wait until no new
  LCP candidate for a quiet window.
- No resume, report, upload or dashboard for URL results (requirements: out of scope). **Upgrade:** map URL results to
  the report pipeline if people use the mode for long runs.

Verified on 2026-12-11 in the runner image: `urls http://test-shop:3000/ssg http://test-shop:3000/csr
https://example.com/ --network none --network fast-4g --repetitions 3` → 18 measurements, 0 failed, valid result file.
