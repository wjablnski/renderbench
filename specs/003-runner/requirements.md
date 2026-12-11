# 003 — Measurement runner: requirements

The measurement engine and its CLI: it loads an experiment definition, drives Chromium against the test shops (002)
inside a controlled Docker environment, and writes one immutable JSON result file per experiment. This completes the MVP:
after this feature, research data can be collected.

## Terms

- **Combination** — one value of every dimension: strategy × page × network profile × CPU slowdown × cache mode × API latency.
- **Round** — every combination measured once, in a random order.
- **Measurement** — one measured page load (plus interaction) of one combination in one round.
- **Experiment** — warm-up rounds (discarded) followed by N measured rounds, with one configuration and one environment.

## User stories

- **US-1** As a researcher, I want to describe an experiment in a typed configuration file, so that it is versioned and reviewable.
- **US-2** As a researcher, I want one command to build the environment and run an experiment, so that a measurement series is easy to repeat.
- **US-3** As a researcher, I want a crashed run to continue where it stopped, so that a day-long series is not lost.
- **US-4** As a researcher, I want every result file to carry everything needed to judge and reproduce it, so that the thesis can cite it.
- **US-5** As the developer, I want a quick smoke experiment in CI, so that a broken runner or shop is caught before a long series.

## Functional requirements

### Experiment configuration

- **REQ-CFG-001** THE SYSTEM SHALL accept an experiment defined in TypeScript with `defineExperiment({ name, strategies, pages, networkProfiles, cpuSlowdowns, latenciesMs, cacheModes, repetitions, warmupRounds, seed? })`, where:
  strategies ⊆ {`csr`, `ssr`, `ssg`, `isr`, `rsc-streaming`, `ppr`}; pages ⊆ {`list`, `product`}; network profiles ⊆ {`none`, `fast-4g`, `slow-3g`};
  CPU slowdowns are numbers ≥ 1; latencies are integers 0–10 000 ms; cache modes ⊆ {`cold`, `warm`}; repetitions ≥ 1; warm-up rounds ≥ 0.
- **REQ-CFG-002** WHEN an experiment is loaded THE SYSTEM SHALL validate it with the shared Zod schema and, if invalid, report every problem and exit before any measurement starts.
- **REQ-CFG-003** WHEN no seed is given THE SYSTEM SHALL generate one and record it in the result.
- **REQ-CFG-004** THE SYSTEM SHALL ship two experiments: `experiments/smoke.ts` (every strategy and page, no throttling, 1 repetition, no warm-up) and `experiments/thesis.ts` (full factorial: all strategies, both pages, all three network profiles, CPU 1× and 4×, cold and warm, latencies 0/100/300/1000 ms, 30 repetitions, 3 warm-up rounds).
- **REQ-CFG-005** WHEN an experiment starts THE SYSTEM SHALL print the number of combinations and measurements and an estimated duration.

### Measurement procedure

- **REQ-RUN-001** THE SYSTEM SHALL run the configured warm-up rounds, discard their results, then run the configured number of measured rounds.
- **REQ-RUN-002** THE SYSTEM SHALL order the combinations of each round randomly, using a PRNG seeded from the experiment seed, so that the same seed and configuration always produce the same plan.
- **REQ-RUN-003** THE SYSTEM SHALL run exactly one measurement at a time.
- **REQ-RUN-004** WHEN measuring in `cold` mode THE SYSTEM SHALL use a new browser context with empty cache and storage.
- **REQ-RUN-005** WHEN measuring in `warm` mode THE SYSTEM SHALL use a new browser context, load the same URL once without throttling (priming, not recorded), then perform the measured load in that context.
- **REQ-RUN-006** WHEN a measurement starts THE SYSTEM SHALL apply its network profile and CPU slowdown through the Chrome DevTools Protocol before navigation, with network profile values taken from the Chrome DevTools presets.
- **REQ-RUN-007** WHEN a measurement's API latency differs from the mock API's current setting THE SYSTEM SHALL set it through `PUT /__control` and confirm the response before navigating.
- **REQ-RUN-008** THE SYSTEM SHALL measure the `list` page as list page 1 and the `product` page as product 1 of the strategy, at a fixed viewport of 1280×800.
- **REQ-RUN-009** THE SYSTEM SHALL collect LCP, CLS, FCP and TTFB on every measurement with the `web-vitals` library, and INP on `product` measurements from a scripted click on "Add to cart".
- **REQ-RUN-010** THE SYSTEM SHALL consider a page loaded when its main content (heading and all prices, or the add-to-cart button) is visible, then perform the interaction (product page), then finalise and read the metrics.
- **REQ-RUN-011** WHEN a measurement fails or exceeds its timeout (60 s) THE SYSTEM SHALL record it as a failure with the error message and continue with the next measurement.
- **REQ-RUN-012** WHEN an experiment starts THE SYSTEM SHALL check that the mock API and both shops respond, and abort with a clear message if not.
- **REQ-RUN-013** THE SYSTEM SHALL map each strategy to its shop base URL (test shop or PPR shop) through configuration, with defaults matching the Docker environment.

### Interruption and resume

- **REQ-RUN-020** THE SYSTEM SHALL append every completed measurement to a partial result file immediately.
- **REQ-RUN-021** WHEN started with `--resume <partial file>` THE SYSTEM SHALL continue the same plan after the last completed measurement, provided the configuration, seed, commit and environment match the partial file; otherwise it SHALL refuse with the list of differences.
- **REQ-RUN-022** WHEN resuming THE SYSTEM SHALL first run the warm-up rounds again (discarded), because a restart leaves servers and caches cold, and record the interruption in the result.
- **REQ-RUN-023** WHILE running THE SYSTEM SHALL report progress (completed / total measurements, failures, estimated time left) at least once per minute.

### Result file

- **REQ-RES-001** WHEN the last measurement completes THE SYSTEM SHALL write one JSON result file `results/<UTC timestamp>-<experiment name>.json`, valid against the shared Zod result schema, and SHALL never overwrite an existing file.
- **REQ-RES-002** THE SYSTEM SHALL record per measurement: the combination, round number, position in the round, start time, all collected metric values (or `null` when a metric was not reported) or the failure message.
- **REQ-RES-003** THE SYSTEM SHALL record per experiment: the validated configuration, seed, start and end time, interruptions; commit SHA and whether the working tree had uncommitted changes; versions of Node.js, Next.js, React, Playwright, Chromium and web-vitals; Docker version; CPU set and memory limit of every container; host CPU model, core count, RAM and OS; a browser CPU calibration value (duration of a fixed workload).
- **REQ-RES-004** WHEN the working tree has uncommitted changes THE SYSTEM SHALL print a warning before starting.

### CLI and environment

- **REQ-CLI-001** THE SYSTEM SHALL provide a CLI `rbench run <experiment file> [--resume <partial file>] [--strict]`, exiting non-zero on invalid configuration, unreachable services or a resume mismatch, and zero otherwise; recorded measurement failures do not change the exit code unless `--strict` is given, in which case any failed measurement SHALL make the exit code non-zero.
- **REQ-CLI-002** THE SYSTEM SHALL provide `rbench check`, which verifies identical visible content across strategies (REQ-CI-011) and that network throttling takes effect, exiting non-zero on any failure.
- **REQ-ENV-001** THE SYSTEM SHALL provide `docker-compose.yml` with the services `mock-api`, `test-shop`, `test-shop-ppr` and `runner`, each pinned to its own CPU cores and given a fixed memory limit.
- **REQ-ENV-002** THE SYSTEM SHALL provide one command (`pnpm bench <experiment file>`) that builds the images, starts the services, runs the experiment in the runner container and leaves the result in `./results` on the host.
- **REQ-ENV-003** THE SYSTEM SHALL build the shop images as production builds whose browser-side API URL points to the `mock-api` service.
- **REQ-ENV-004** THE SYSTEM SHALL pin all base images to exact versions.
- **REQ-ENV-005** THE SYSTEM SHALL keep `results/` out of version control.

### Verification in CI

- **REQ-CI-010** WHEN CI runs THE SYSTEM SHALL execute `experiments/smoke.ts` through the Docker environment and fail if any measurement failed or the result file is invalid. CI results are never used as research data.
- **REQ-CI-011** WHEN CI runs THE SYSTEM SHALL check with Playwright that all six strategies render identical visible content for list page 1, list page 2 and product 1 (deferred from 002).

## Non-functional requirements

- **NFR-RUN-001** Instrumentation (web-vitals injection, metric collection) SHALL be identical for every strategy.
- **NFR-RUN-002** Plan generation SHALL be deterministic for a given configuration and seed, verified by a unit test.
- **NFR-RUN-003** The runner SHALL add no dependencies beyond Playwright, web-vitals and Zod; argument parsing uses `node:util`.
- **NFR-RUN-004** Configuration loading, plan generation, resume matching and result validation SHALL have unit tests; the full path is covered by the CI smoke run.
- **NFR-RUN-005** CI SHALL finish in under 10 minutes including the smoke run.
- **NFR-RUN-006** Every decision that can influence results (throttling values, priming, metric finalisation, CPU pinning, viewport) SHALL be documented in `design.md` (constitution §2).

## Out of scope

- Lighthouse and TBT — a later feature (decided in Phase 2).
- Statistics and reports (`rbench report`, CSV) — feature 004.
- Build-output analysis (JS size, client components) — feature 005.
- Database, upload and dashboard — features 006–007.
- Measuring arbitrary URLs — feature 008.
- Browsers other than Chromium, mobile device emulation, parallel measurements, running in the cloud.
- Committing result files to the repository.
