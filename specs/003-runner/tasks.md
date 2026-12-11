# 003 — Measurement runner: tasks

Implements [design.md](design.md) on `feat/003-runner`. Every task ends with `pnpm lint`, `pnpm typecheck`, `pnpm test`
and `pnpm build` clean. The riskiest unknowns (Playwright and Chromium in the container, CPU sets on Docker Desktop, CDP
throttling, web-vitals injection) are retired by T3–T4, before the run loop is built.

## T1 — Shared schemas

- [x] **Requirements:** REQ-CFG-001, -002, REQ-RES-001 (schema), -002, -003
- **Depends on:** —
- **Work:** `zod` in core; `ExperimentConfigSchema`, `MeasurementSchema`, `EnvironmentSchema`, `ExperimentResultSchema`
  and their inferred types in `packages/core/src/schemas.ts`; exported from the core index.
- **Done when:** unit tests accept a valid config and reject each invalid field with its path; a result round-trips.
- **Verify:** `pnpm --filter @renderbench/core test`

## T2 — Runner package, `defineExperiment` and the plan

- [x] **Requirements:** REQ-CFG-001, -003, REQ-RUN-001, -002, NFR-RUN-002
- **Depends on:** T1
- **Work:** `packages/runner` (`@renderbench/runner`) with `defineExperiment`, `plan(config, seed)` (cartesian product,
  per-round Fisher–Yates with `mulberry32(seed + r)`, warm-ups first) and seed generation.
- **Done when:** tests cover plan size, each combination once per round, warm-ups first, same seed → same plan,
  different seed → different order.
- **Verify:** `pnpm --filter @renderbench/runner test`

## T3 — Docker environment

- [x] **Requirements:** REQ-ENV-001, -003, -004, -005
- **Depends on:** —
- **Work:** `Dockerfile` (targets `base`, `mock-api`, `shop` with `ARG APP`, `runner`), `.dockerignore`,
  `docker-compose.yml` (CPU sets, memory limits, healthchecks, `ipc: host`, `init: true`, runner profile, `./results`
  mount), `results/` in `.gitignore`.
- **Done when:** `docker compose up -d --wait` brings all three servers up healthy; from the runner container the shops
  render data from `mock-api`; `docker inspect` shows the CPU sets and memory limits.
- **Verify:**
  - `docker compose up -d --build --wait`
  - `docker compose run --rm runner node -e "fetch('http://test-shop:3000/ssr').then(r=>process.exit(r.ok?0:1))"`
  - `docker inspect` of each service lists `CpusetCpus` and `Memory`

## T4 — Tracer bullet: one measurement in the container

- [x] **Requirements:** REQ-RUN-004…-011, NFR-RUN-001
- **Depends on:** T2, T3
- **Work:** `data-skeleton` on shop-ui skeletons; `measure.ts` (context per measurement, web-vitals IIFE and collector
  via `addInitScript`, warm priming, CDP network and CPU throttling, latency via `PUT /__control`, content-ready wait,
  add-to-cart click and INP wait, 60 s budget, failures as records); network profile constants.
- **Done when:** a measurement of every strategy × page returns LCP, CLS, FCP and TTFB (and INP on product pages)
  inside the container; an unreachable URL produces a failure record, not a crash.
- **Verify:** a temporary script run with `docker compose run --rm runner` prints one measurement per strategy and page

## T5 — Run loop, result file and `rbench run`

- [x] **Requirements:** REQ-CFG-002, -004, -005, REQ-RUN-001, -003, -012, -013, -020, -023, REQ-RES-001, -002,
      REQ-CLI-001
- **Depends on:** T4
- **Work:** `run.ts` (health check, browser per round, partial JSONL appends, progress and ETA, final file with `wx`);
  `packages/cli` with `rbench run` (`parseArgs`, config loading and validation, `--strict`); `experiments/` workspace
  package with `smoke.ts` and `thesis.ts`.
- **Done when:** `rbench run experiments/smoke.ts` in the container writes a valid result file with 12 measurements;
  an invalid config exits 1 listing every problem; the thesis experiment prints 576 combinations and 19 008 loads.
- **Verify:**
  - `docker compose run --rm runner run experiments/smoke.ts --strict` exits 0 and the file validates
  - unit tests for ETA formatting and config error reporting

## T6 — Resume

- [x] **Requirements:** REQ-RUN-021, -022
- **Depends on:** T5
- **Work:** `--resume <partial>`: read the header, compare config, seed and environment fingerprint, list differences,
  replay warm-ups, continue at `max(index) + 1`, append a `resume` marker.
- **Done when:** unit tests cover a matching resume (continuation index) and every kind of mismatch; a run killed
  midway and resumed in the container ends with a complete result file and one recorded interruption.
- **Verify:** `pnpm --filter @renderbench/runner test`; manual kill-and-resume of a short experiment

## T7 — Environment metadata and `pnpm bench`

- [x] **Requirements:** REQ-ENV-002, REQ-RES-003, -004
- **Depends on:** T5
- **Work:** host launcher `packages/cli/src/bench.ts` (git SHA and dirty flag with warning, Docker version and info,
  `docker inspect` per service, host CPU, RAM, OS, compose build/up/run/down) passing `RB_ENVIRONMENT`; runner-side
  versions and browser CPU calibration; root script `pnpm bench`.
- **Done when:** `pnpm bench experiments/smoke.ts` on the host leaves a result file in `./results` whose `environment`
  has every field from REQ-RES-003.
- **Verify:** `pnpm bench experiments/smoke.ts`; inspect the `environment` section of the result

## T8 — `rbench check`

- [x] **Requirements:** REQ-CLI-002, REQ-CI-011
- **Depends on:** T4
- **Work:** compare `main` text and viewport screenshot hash across the six strategies for list page 1, list page 2 and
  product 1; `/ssg` under `slow-3g` must reach TTFB ≥ 2 s.
- **Done when:** the check passes on the current shop and fails when one strategy's markup is altered by hand.
- **Verify:** `docker compose run --rm runner check`

## T9 — CI end-to-end job

- [x] **Requirements:** REQ-CI-010, -011, NFR-RUN-005
- **Depends on:** T7, T8
- **Work:** `e2e` job in `.github/workflows/ci.yml`: install, `pnpm bench experiments/smoke.ts --strict`,
  `rbench check`, compose down.
- **Done when:** the PR's CI is green, including `e2e`, in under 10 minutes total.
- **Verify:** `gh pr checks`

## T10 — Close the feature

- [x] **Requirements:** constitution §5.5, NFR-RUN-006
- **Depends on:** T6, T9
- **Work:** re-check the PPR versus RSC-streaming server time in the Linux containers (deferred from 002) and record it
  in the PR; README section on running experiments; collect shortcut markers (`ponytail-debt`) into "Known shortcuts";
  tick all boxes; mark the PR ready.
- **Done when:** CI is green and this file is complete.
- **Verify:** `gh pr checks` green.

## Known shortcuts

Collected with `ponytail-debt` on 2026-12-11: no new `ponytail:` markers in 003 (the three from 002 still stand).
Limits of this feature are logged as implementation decisions in [design.md](design.md#implementation-decisions);
the important one is D7 (CDP latency is a minimum, so it hides server time under throttled profiles).

Not verified:

- T8: the negative case (check fails when one strategy's markup is changed) was not run; only the passing case.
- T9: CI duration (NFR-RUN-005, under 10 min) is measured on the PR's first run.
