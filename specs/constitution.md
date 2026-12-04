# renderbench Constitution

Non-negotiable principles for every feature, spec and line of code in this repository.
A spec may add rules; it may not break these. Amendments are listed at the end.

renderbench is an open-source tool that compares Next.js rendering strategies for performance.
It is the research instrument of a master's thesis, so **trustworthy measurements outrank convenience**.

## 1. Spec-driven development

1. Work moves in phases: requirements → design → tasks → implementation. Each phase ends with explicit owner approval.
2. The spec is the source of truth. If implementation needs a spec change, the spec is changed (and approved) first.
3. Each feature lives in `specs/NNN-feature-name/` with `requirements.md`, `design.md`, `tasks.md`.
4. Requirements use EARS ("WHEN … THE SYSTEM SHALL …") and carry stable IDs: `REQ-<AREA>-NNN` (e.g. `REQ-RUN-003`).
   Functional and non-functional requirements are separate; every requirements file has an "Out of scope" section.
5. Every design element and task references the requirement IDs it serves. Untraceable code is not written.
6. Design decisions are recorded as short ADRs inside `design.md` (context, decision, consequences).

## 2. Measurement integrity

These rules are requirements, never "extra complexity". Any decision that can influence results
(caching, ordering, isolation, versions, environment) is documented in the relevant `design.md`.

1. **Production builds only.** Never measure `next dev`.
2. **Controlled environment.** Measurements run locally in Docker with fixed CPU and RAM limits.
   The browser runs inside a container. The runner executes measurements sequentially, never in parallel.
   The runner never runs in the cloud. CI results are never used as research data.
3. **Identical UI.** Every strategy renders the same presentational components with the same data.
   Only data fetching and rendering differ.
4. **Deterministic inputs.** Test data is generated from a fixed seed. Mock API latency is fixed per request
   (no jitter) and is an explicit experiment parameter.
5. **Repetition and warm-up.** Every combination runs warm-up iterations (discarded) followed by N measured repetitions.
6. **Randomized order.** Variant order is randomized within each repetition block; the seed is recorded.
7. **Isolation.** Cold-cache measurements use a fresh browser context per measurement. Warm-cache mode is explicit
   and labelled in results — the two are never mixed.
8. **Full provenance.** Every result file records: commit SHA, tool and library versions (Next.js, Chromium, Playwright,
   Node, Docker), container CPU/RAM limits, host resources, experiment config, random seed and timestamps.
9. **Immutable results.** A result file is never edited after it is written. Corrections mean a new run.
10. **No silent data removal.** Outliers are not removed. Failed measurements are recorded as failures, not dropped.
11. **Frozen toolchain during a study.** Dependencies, Docker and the OS are not upgraded in the middle of a measurement series.
    A toolchain change starts a new series.

## 3. Statistical rigor

1. Web performance metrics are skewed; methods are non-parametric unless a spec justifies otherwise.
2. Results report n, median, p75, IQR and a bootstrap 95% confidence interval of the median.
3. Differences between strategies are tested (Kruskal–Wallis, then pairwise Mann–Whitney U with Holm correction)
   and sized (Cliff's delta). Significance alone never stands without an effect size.
4. Statistical functions are unit-tested against reference values from an established package (R or SciPy).
5. Raw per-measurement data is always exportable (CSV) so every number can be re-derived outside the tool.

## 4. Reproducibility

1. Exact dependency versions are pinned (no ranges) and the lockfile is committed.
2. A fresh clone reaches a running experiment with one documented command.
3. Experiment configuration is TypeScript, validated with Zod at load time; invalid config fails before anything runs.

## 5. Minimalism (Ponytail)

1. The goal is the least code to maintain, not code golf.
2. Before adding code, prefer in order: the platform (browser/Node APIs), existing repo code, features of Next.js,
   Playwright or Drizzle. A new dependency requires a justification in `design.md`.
3. No speculative abstractions, wrappers, factories or "future" configuration. Abstract on the second real use.
4. Comments explain _why_, never _what_.
5. Every known shortcut is marked `// ponytail: <the limit>, <when to upgrade>`. Before a feature closes,
   these markers are collected into the "Known shortcuts" section of its `tasks.md`.
6. Never simplified away: validation at system boundaries (experiment config, result upload), error handling,
   security, accessibility, tests, and anything in sections 2–3.
7. When minimalism conflicts with a spec, the spec wins; an over-engineered spec is fixed by proposing a spec change.

## 6. Code quality

1. TypeScript `strict` everywhere. No `any`; `unknown` plus Zod parsing at boundaries.
2. Shared types and schemas live in `packages/core`; other packages import them, never redefine them.
3. Errors are explicit and carry context; nothing is swallowed silently.
4. Biome formats and lints the whole repo. Lint, format check and typecheck must be clean.
5. Code, names, comments, specs and README are written in English.

## 7. Testing

1. `core`: unit tests (Vitest) — statistics, parsing, schemas.
2. `runner` and API endpoints: integration tests.
3. `dashboard`: end-to-end smoke test (Playwright).
4. CI (GitHub Actions) runs lint, typecheck, tests and a Playwright smoke run with 1 repetition.
5. A task is done only when its tests pass, lint and typecheck are clean and its checkbox is ticked in `tasks.md`.

## 8. Security and accessibility

1. Secrets live in environment variables and are never committed.
2. Result upload requires a bearer token and validates the payload with the shared Zod schema.
3. The public dashboard is read-only.
4. The dashboard meets WCAG 2.2 AA.

## 9. Repository conventions

1. Monorepo: pnpm workspaces + Turborepo. `apps/` for deployables (`test-shop`, `mock-api`, `dashboard`),
   `packages/` for libraries (`core`, `runner`, `cli`, `db`).
2. One branch per feature (`feat/NNN-feature-name`), merged into `main` via pull request with green CI.
   Merges keep individual commits (no squash).
3. Small commits following Conventional Commits.
4. The README is portfolio-grade: screenshots, one-command quick start, methodology and architecture decisions.

## Amendments

| Date       | Change          | Approved by   |
| ---------- | --------------- | ------------- |
| 2026-12-04 | Initial version | Project owner |
