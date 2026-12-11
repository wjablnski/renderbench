# 009 — Total Blocking Time: design

Implements [requirements.md](requirements.md).

- The injected instrumentation adds a `PerformanceObserver` for `longtask` entries next to web-vitals.
- `settled()` waits for idle (REQ-TBT-002); `totalBlockingTime()` applies Lighthouse's rule (tasks straddling FCP are
  clipped at FCP, then 50 ms is subtracted).
- `tbt` is a new nullable metric in the shared schema (`default(null)`), a column in `measurements` (migration 0002),
  and a metric of the `run_aggregates` view (migration 0003 recreates it).

## Implementation decisions

| #   | Decision                                                                                                                                                                                                                                                  |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Long Tasks in the existing run instead of Lighthouse: no second page load per measurement, no large dependency, the same throttling and context as every other metric. The window ends at idle, a simplified TTI (Lighthouse uses 5 s and network quiet). |
| D2  | Idle = load event ended + 500 ms without a long task. Waiting for the load event makes sure all scripts were fetched and run, so hydration on slow networks is inside the window.                                                                         |
| D3  | The INP click moves after idle: it now measures an interaction with a hydrated page, the same for every strategy. Series measured before 009 clicked as soon as the content was shown; do not mix them in one comparison.                                 |
| D4  | Verified: test shop at CPU 1× gives TBT 0 ms (no task over 50 ms on the reference machine); at 6× CSR and SSG list pages give ~110 ms.                                                                                                                    |
