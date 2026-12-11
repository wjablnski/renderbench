# 009 — Total Blocking Time: tasks

## T1 — Measure TBT

- [x] **Requirements:** REQ-TBT-001, -002, -004, NFR-TBT-001
- **Done when:** unit tests for `totalBlockingTime` and old files pass; a real run shows TBT > 0 under CPU throttling.

## T2 — Store, report and show TBT

- [x] **Requirements:** REQ-TBT-003
- **Done when:** migrations apply; report, CSV and dashboard tests pass; CI green.

## Known shortcuts

- The idle window (500 ms) is shorter than Lighthouse's TTI (5 s quiet). **Ceiling:** a long task more than 500 ms
  after the previous one is missed. **Upgrade:** lengthen the window if TBT varies more than LCP between repetitions.
