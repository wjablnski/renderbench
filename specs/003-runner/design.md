# 003 — Measurement runner: design

Implements [requirements.md](requirements.md). Sources checked on 2026-12-04: `web-vitals@6.2.3` README, Chrome DevTools
`front_end/core/sdk/NetworkManager.ts` (devtools-frontend commit `4c610cc3ec`), Chrome DevTools Protocol definitions
(`devtools-protocol@0.0.1762403`), Docker Compose file reference, Playwright 1.65.2 Docker image.

## Packages and files

```
packages/core/        + Zod schemas and types: ExperimentConfig, Measurement, ExperimentResult, Environment
packages/runner/      @renderbench/runner  measurement engine: plan, measure, run, resume (Playwright, web-vitals)
packages/cli/         @renderbench/cli     `rbench run` and `rbench check` (in the runner container) and `bench.ts` (host launcher)
experiments/          @renderbench/experiments  smoke.ts, thesis.ts (a workspace package, so they typecheck and
                                                resolve `@renderbench/runner`)
Dockerfile            targets: mock-api, shop (ARG APP), runner
docker-compose.yml    services: mock-api, test-shop, test-shop-ppr, runner
results/              git-ignored output (REQ-ENV-005)
```

New dependencies: `zod@4.6.7` (core — schemas at the trust boundaries), `playwright@1.65.2` and `web-vitals@6.2.3`
(runner). Nothing else (NFR-RUN-003). `pnpm-workspace.yaml` gains the `experiments` glob.

## Experiment configuration (REQ-CFG-*)

`defineExperiment(config)` returns its argument typed as `ExperimentConfig`; validation happens when the CLI loads the
file (`ExperimentConfigSchema.safeParse`, every issue printed with its path, exit 1 — REQ-CFG-002). The seed is optional;
a missing seed is drawn from `crypto.getRandomValues` and recorded (REQ-CFG-003).

## Plan (REQ-RUN-001…-003, NFR-RUN-002)

`plan(config, seed)` is a pure function:

1. `combinations` = cartesian product of the six dimensions (fixed dimension order, so the product is stable).
2. For each round r in `0 … warmupRounds + repetitions − 1`: shuffle the combinations with Fisher–Yates driven by
   `mulberry32(seed + r)` (from core).
3. Output: an array of `{ index, round, position, warmup, combination }`. `index` is the global position — the resume key.

Interleaving rounds (rather than 30 back-to-back repetitions of one combination) spreads slow drift of the host over
all strategies equally.

## One measurement (REQ-RUN-004…-011)

```
browser (relaunched at the start of every round)
└─ context = browser.newContext({ viewport: 1280×800, deviceScaleFactor: 1 })   // fresh cache, storage, sockets
   ├─ addInitScript(web-vitals IIFE + collector)                                 // same for every strategy
   ├─ warm mode: page.goto(url) unthrottled, wait for content-ready             // priming, not recorded
   ├─ cdp = newCDPSession(page); Network.enable;
   │  Network.emulateNetworkConditions(profile); Emulation.setCPUThrottlingRate(slowdown)
   ├─ page.goto(url)  →  wait for content-ready  →  wait for network idle
   ├─ product page: click the "Add to cart" button  →  wait until INP is reported (≤ 5 s)
   └─ read window.__rbMetrics  →  close context
```

- **Latency** is set on the mock API before the measurement when it differs from the last value set (REQ-RUN-007).
- **Content-ready** (REQ-RUN-010): an `h1` exists inside `main`, no element with `data-skeleton` remains, and no
  `[role="alert"]` is present (an error state fails the measurement). The skeleton components in shop-ui get a
  `data-skeleton` attribute — the same markup change for every strategy.
- **Metrics** (REQ-RUN-009): the collector registers `onLCP`, `onCLS`, `onFCP`, `onTTFB`, `onINP` with
  `reportAllChanges: true` and stores the latest value per metric. The web-vitals README states that the final value is
  the same with or without `reportAllChanges`, so no page-hide simulation is needed. INP: `first-input` entries are
  always observed, so a single click yields a value; the default `durationThreshold` (40 ms) is kept.
- **Timeout** (REQ-RUN-011): the whole sequence runs under a 60 s budget; any error becomes
  `{ error: message }` in the measurement record.
- **URLs** (REQ-RUN-008, -013): `<base>/<strategy>` and `<base>/<strategy>/products/1`; base = `RB_SHOP_URL`
  (default `http://test-shop:3000`) or `RB_PPR_URL` (default `http://test-shop-ppr:3001`) for `ppr`; mock API at
  `RB_API_URL` (default `http://mock-api:4000`).

### Network profiles (REQ-RUN-006)

Values copied from Chrome DevTools presets and applied with `Network.emulateNetworkConditions` (`latency` = minimum ms
from request sent to response headers, throughputs in bytes per second, aggregated over all connections). The command
is marked deprecated in favour of the experimental `emulateNetworkConditionsByRule`; it still works in the pinned
Chromium and its semantics match the presets, so it is used until the pinned Chromium drops it (ADR-007). CPU:
`Emulation.setCPUThrottlingRate({ rate })`, a slowdown factor where 1 means none.

| Profile   | Download (B/s)           | Upload (B/s)             | Latency (ms)    |
| --------- | ------------------------ | ------------------------ | --------------- |
| `none`    | no emulation             | no emulation             | 0               |
| `fast-4g` | 1 012 500 (9 Mbps × 0.9) | 168 750 (1.5 Mbps × 0.9) | 165 (60 × 2.75) |
| `slow-3g` | 50 000 (500 kbps × 0.8)  | 50 000 (500 kbps × 0.8)  | 2000 (400 × 5)  |

## Run, progress and resume (REQ-RUN-012, -020…-023)

- **Health check** before anything: `GET /__control` on the API, `GET /` on both shops (REQ-RUN-012).
- **Partial file** `results/<timestamp>-<name>.partial.jsonl`: line 1 is a header `{ config, seed, environment,
  startedAt }`; each further line is one measurement (warm-ups are not written) or `{ type: "resume", at }`. Lines are
  appended with `appendFileSync`, so a crash loses at most the measurement in progress.
- **Resume:** header `config`, `seed` and the environment fingerprint (commit, dirty flag, image IDs, CPU sets, memory
  limits, tool versions) must be deep-equal to the current ones; otherwise the CLI prints each differing field and exits
  1. The run then replays the warm-up rounds and continues at `max(index) + 1` (REQ-RUN-022).
- **Progress:** one line at most every 60 s: `1234/19008 (6.5 %), 2 failed, ~70 h 10 min left`, ETA from the mean
  duration of completed measurements. Before starting, the estimate uses fixed per-profile guesses
  (`none` 3 s, `fast-4g` 6 s, `slow-3g` 25 s; ×1.5 for warm) (REQ-CFG-005).
- **Final file** (REQ-RES-001): measurements + header → `ExperimentResultSchema.parse` → written with the `wx` flag
  (fails instead of overwriting) → partial file deleted.

## Environment metadata (REQ-RES-003, -004)

Collected in two places, merged in the header:

- **Host launcher** (`bench.ts`, runs on the host): commit SHA and dirty flag (`git`), Docker version and `docker info`
  (VM CPUs, memory, kernel), `docker inspect` of every service (image ID, `CpusetCpus`, `Memory`), host CPU model,
  logical cores, RAM and OS (`node:os`). Passed to the runner container as `RB_ENVIRONMENT` (JSON).
- **Runner**: Node.js and Playwright versions, Chromium version (`browser.version()`), web-vitals, Next.js and React
  versions (resolved from the workspace installed from the same frozen lockfile as the shop images), and a **browser
  CPU calibration**: median duration of a fixed JS workload run 5 times in an unthrottled page at start (ADR-004).

## Docker environment (REQ-ENV-*)

One `Dockerfile`, three targets, all from pinned images (REQ-ENV-004):

- `base` (`node:26.14.0-slim`): pnpm, `pnpm install --frozen-lockfile` of the whole workspace.
- `mock-api` (from base): `node apps/mock-api/src/main.ts`.
- `shop` (from base, `ARG APP`): `pnpm --filter @renderbench/$APP build` with
  `NEXT_PUBLIC_MOCK_API_URL=http://mock-api:4000` (inlined, REQ-ENV-003; prerendering uses the in-process API from 002),
  runtime `MOCK_API_URL=http://mock-api:4000`, `next start`.
- `runner` (`mcr.microsoft.com/playwright:v1.65.2-noble`, which ships Node 26.14.0 and the matching Chromium): pnpm,
  frozen install, entry `node packages/cli/src/main.ts`.

`docker-compose.yml` (REQ-ENV-001) uses the service attributes `cpuset` and `mem_limit`. CPU sets on the 12 CPUs of the Docker VM, cores 0–1 left to the VM and daemon:

| Service         | CPU set | Memory | Notes                                                                                                                            |
| --------------- | ------- | ------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `mock-api`      | 2       | 256 MB | healthcheck on `/__control`                                                                                                      |
| `test-shop`     | 3–4     | 1 GB   | healthcheck on `/`                                                                                                               |
| `test-shop-ppr` | 5–6     | 1 GB   | healthcheck on `/`                                                                                                               |
| `runner`        | 7–10    | 4 GB   | `ipc: host`, `init: true` (Playwright's Docker advice); `./results` mounted; compose profile `runner`, so `up` does not start it |

`pnpm bench <experiment> [--resume <partial>]` (REQ-ENV-002) runs `bench.ts`: warn if dirty → `docker compose build` →
`docker compose up -d --wait` → collect metadata → `docker compose run --rm runner run <experiment> …` →
`docker compose down`. A fresh `up` per run means servers always start cold, and warm-up rounds handle that.

## CI (REQ-CI-010, -011)

A second job `e2e` (ubuntu, Docker available): `pnpm install` → `pnpm bench experiments/smoke.ts --strict` →
`docker compose run --rm runner check` (REQ-CLI-002). `check` (1) loads list page 1, list page 2 and product 1 for
all six strategies after content-ready and compares `main` inner text and a viewport screenshot hash; any difference
fails; (2) loads `/ssg` under `slow-3g` and fails unless TTFB ≥ 2 s, proving throttling takes effect
(ADR-007). CI result files are uploaded nowhere and discarded.

## Decisions (ADRs)

### ADR-001 — Rounds with seeded shuffle

Order effects (cache state, thermal drift, background activity) must not correlate with strategy. A full random
permutation per round plus interleaving achieves that and keeps the plan reproducible from the seed.

### ADR-002 — Fresh context per measurement, browser relaunched per round

A new context isolates HTTP cache, storage and connection pool (cold mode is truly cold; warm mode is "returning
visitor within one session"). Relaunching Chromium each round bounds memory growth and drift over a day-long run.

### ADR-003 — `reportAllChanges` instead of simulated page hide

Faking `visibilitychange` depends on web-vitals internals; `reportAllChanges` is a documented API with the same final
values. Cost: a few extra callback invocations per page, identical for every strategy.

### ADR-004 — Browser CPU calibration recorded per experiment

CDP CPU throttling multiplies whatever the host gives. A calibration number (ms for a fixed workload) makes results
from different machines or sessions comparable and flags a degraded host. It is recorded, never used to adjust data.

### ADR-005 — Host launcher collects Docker metadata

The runner container cannot see other containers' limits or the git repository. The launcher on the host can, and it
already drives `docker compose`, so it is the single place that knows the whole environment.

### ADR-006 — `experiments/` as a workspace package

Experiment files import `defineExperiment` from `@renderbench/runner`. As a workspace package they resolve it at
runtime (Node type stripping) and are typechecked by `pnpm typecheck` like any other code.

### ADR-007 — Deprecated `Network.emulateNetworkConditions` over the experimental replacement

Both exist in the pinned Chromium. The deprecated one has fixed, documented semantics matching the DevTools presets;
the replacement is experimental and may change between Chromium versions. Because a silent no-op would corrupt data,
`rbench check` in CI asserts that throttling takes effect.

## Decisions that can influence results (NFR-RUN-006)

| Topic           | Decision                                                                                                               |
| --------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Order           | seeded shuffle per round, interleaved rounds (ADR-001)                                                                 |
| Isolation       | fresh context per measurement; browser relaunched per round; one measurement at a time (ADR-002)                       |
| Warm cache      | priming load unthrottled in the same context; measured load throttled                                                  |
| Throttling      | DevTools presets via CDP; CPU via `Emulation.setCPUThrottlingRate`, relative to the pinned runner cores                |
| CPU pinning     | own cores per service; SMT siblings in the Docker VM cannot be controlled on Docker Desktop — recorded as a limitation |
| Instrumentation | the same web-vitals IIFE and collector injected into every page (NFR-RUN-001)                                          |
| Content-ready   | `h1` present, no `data-skeleton`, no error; then network idle                                                          |
| Viewport        | 1280×800, DPR 1, desktop                                                                                               |
| Server state    | services restarted per `pnpm bench`; warm-up rounds (also after resume) bring them to steady state                     |
| Host            | measurements only in the Linux containers — never on the Windows host (002 finding)                                    |

## Testing

- **core (unit):** config schema accepts the shipped experiments and rejects each invalid field; result schema
  round-trip.
- **runner (unit):** plan — size, every combination exactly once per round, warm-ups first, same seed → same plan,
  different seed → different order; resume — mismatch lists differing fields, continuation index; ETA formatting.
- **full path:** CI smoke run through Docker (`--strict`) and `check` (REQ-CI-010, -011), including the throttling
  check (ADR-007).

## Spec changes (approved 2026-12-04, applied to requirements.md)

- **REQ-CLI-001:** add the flag `--strict`: "WHEN `--strict` is given and any measurement failed THE SYSTEM SHALL exit
  non-zero." (CI needs a failing exit code; research runs keep exit 0.)
- **REQ-CLI-002 (new):** add the command `rbench check` (identical content, throttling in effect), exiting non-zero on any
  failure (REQ-CI-011, ADR-007).
- **REQ-RES-003:** add "a browser CPU calibration value" to the recorded metadata (ADR-004).

## Risks

| Risk                                                                                                  | Mitigation                                                                                                                    |
| ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| slow-3g CSR pages approach the 60 s timeout                                                           | measured in the first throttled task; timeout is a constant, raised via spec change if needed                                 |
| Docker Desktop CPU sets map to SMT siblings                                                           | recorded limitation; Linux host recommended for the final thesis series                                                       |
| Thesis duration: 576 combinations × 33 rounds = 19 008 loads, ~75 h by the initial guesses (≈ 3 days) | resume (REQ-RUN-021); the estimate is printed before starting; real per-profile durations measured in the first throttled run |
| Throttling silently not applied (deprecated CDP command)                                              | `rbench check` in CI: a `slow-3g` load of `/ssg` must take TTFB ≥ 2 s                                                         |
| Playwright image Node/Chromium drift                                                                  | image pinned to `v1.65.2-noble`; versions recorded per result                                                                 |

## Implementation decisions

Made during implementation without a separate approval round (owner's instruction of 2026-12-11: follow the specs, log
choices, no questions).

| #   | Task | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | T3   | Base images pinned by tag **and digest**; `.dockerignore` is an allow-list (keeps `PROMPT.md` and local files out of images); `NEXT_TELEMETRY_DISABLED=1` in all images. CPU sets overridable via `RB_CPUSET_*` only so CI runners with 4 CPUs can start the stack.                                                                                                                                                                                                                                        |
| D2  | T4   | Content-ready = `main h1` present, no `[data-skeleton]`, **every image intersecting the viewport `complete`**. `networkidle` was dropped: in warm mode Next.js link prefetches stayed pending ~30 s (Chrome aborts them) long after the content was shown, which only slowed the run.                                                                                                                                                                                                                      |
| D3  | T4   | Error state is detected as `main [role="alert"]`: Next.js's route announcer also carries `role="alert"`.                                                                                                                                                                                                                                                                                                                                                                                                   |
| D4  | T4   | Chromium runs in the new headless mode (`channel: "chromium"`, the full browser) rather than `chromium-headless-shell`, to be closer to real Chrome. No GPU in the container: software rendering, equal for all strategies.                                                                                                                                                                                                                                                                                |
| D5  | T4   | Warm mode primes in a separate tab of the same context, closes it, then measures in a new tab (no same-URL navigation, which Chrome may treat specially).                                                                                                                                                                                                                                                                                                                                                  |
| D6  | T4   | Missing INP after the click (5 s wait) is recorded as `inp: null`, not as a failed measurement. Event Timing durations are rounded to 8 ms, so INP values are multiples of 8.                                                                                                                                                                                                                                                                                                                              |
| D7  | T4   | **Known limitation, kept per REQ-RUN-006:** CDP network latency is a _minimum_ time from request to response headers, not an addition to server time. Measured: with `slow-3g` (2000 ms) and API latency 1000 ms, SSR TTFB = 2006 ms, the same as SSG. Under throttled profiles, server time shorter than the emulated latency is hidden. Packet-level throttling (`tc netem` + `ifb` in the runner container, needs `NET_ADMIN`) was verified to work on Docker Desktop and is the recommended follow-up. |
| D8  | T5   | Pre-run estimate uses per-load guesses from the first container runs: `none` 2 s, `fast-4g` 4 s, `slow-3g` 12 s, warm ×1.3 (the design's 3/6/25 s × 1.5 were too pessimistic). The thesis series is estimated at ~1.5 days; the real ETA comes from measured means while running.                                                                                                                                                                                                                          |
| D9  | T5   | The partial file tags each line (`header`, `measurement`, `resume`); a truncated last line (crash mid-write) is ignored, damage elsewhere stops the resume. On resume the result's `environment` is the one measured at the latest start (fresh CPU calibration); everything else must match.                                                                                                                                                                                                              |
| D10 | T5   | Runner tests do not import `experiments/` (that made a Turborepo dependency cycle); the CLI tests validate the shipped experiments instead.                                                                                                                                                                                                                                                                                                                                                                |
| D11 | T7   | The launcher reads CPU set and memory limit of every service from `docker compose config` (the runner container does not exist before `run`), image IDs from `docker image inspect`. `up --wait` starts only the three servers. `pnpm bench check` runs `rbench check` in the same stack.                                                                                                                                                                                                                  |
| D12 | T8   | `rbench check` compares `main`'s rendered text and the SHA-256 of a 1280×800 viewport screenshot against the first strategy (CSR); the throttling check measures `/ssg` with `slow-3g` and requires TTFB ≥ 2000 ms.                                                                                                                                                                                                                                                                                        |
| D13 | T9   | The CI `e2e` job overrides CPU sets to `0`,`1`,`2`,`3` (GitHub runners have 4 CPUs) and runs `pnpm bench experiments/smoke.ts --strict` and `pnpm bench check`.                                                                                                                                                                                                                                                                                                                                            |
| D14 | T10  | PPR re-check (deferred from 002) in the Linux containers, latency 0, median of 30: product page first chunk 2.3 ms vs 4.7 ms (RSC streaming), full response 10.7 ms vs 6.1 ms; list page 10.5 vs 7.7 ms. The ~40 ms seen on Windows was mostly host timer noise; a ~3–5 ms extra server cost of PPR's dynamic part remains.                                                                                                                                                                                |
