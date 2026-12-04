# 001 — Monorepo foundation: requirements

Sets up the empty monorepo every later feature builds on: workspace layout, toolchain, quality gates and CI.
No product code is written here; `packages/core` exists only as an empty, tested package that proves the pipeline works.

## User stories

- **US-1** As the developer, I want one install command and one command per quality gate, so that I can work on any package the same way.
- **US-2** As the developer, I want every pull request checked automatically, so that `main` always builds, lints and passes tests.
- **US-3** As a researcher, I want the toolchain pinned exactly, so that a measurement series can be reproduced months later (constitution §4).
- **US-4** As a visitor of the repository, I want to see the license and how to set the project up, so that I can use or contribute to it.

## Functional requirements

### Workspace

- **REQ-REPO-001** THE SYSTEM SHALL be a pnpm workspace with packages under `apps/*` and `packages/*`, orchestrated by Turborepo.
- **REQ-REPO-002** THE SYSTEM SHALL contain a package `@renderbench/core` in `packages/core`, written in TypeScript, consumable by other workspace packages.
- **REQ-REPO-003** WHEN a developer runs `pnpm install` on a fresh clone with the required Node.js version THE SYSTEM SHALL install all dependencies from the committed lockfile without changing it.

### Quality gates

- **REQ-REPO-010** WHEN a developer runs `pnpm lint` THE SYSTEM SHALL lint and check formatting of the whole repository with Biome and exit non-zero on any violation.
- **REQ-REPO-011** WHEN a developer runs `pnpm format` THE SYSTEM SHALL apply Biome formatting and safe fixes to the whole repository.
- **REQ-REPO-012** WHEN a developer runs `pnpm typecheck` THE SYSTEM SHALL typecheck every workspace package in TypeScript strict mode and exit non-zero on any error.
- **REQ-REPO-013** WHEN a developer runs `pnpm test` THE SYSTEM SHALL run every workspace package's Vitest suite and exit non-zero on any failure.
- **REQ-REPO-014** WHEN a developer runs `pnpm build` THE SYSTEM SHALL build every workspace package that has a build step.
- **REQ-REPO-015** WHEN typecheck, test or build runs and the inputs of a package have not changed since its last successful run THE SYSTEM SHALL reuse the cached result (Turborepo cache).

### Continuous integration

- **REQ-CI-001** WHEN a pull request targets `main`, or a commit is pushed to `main`, THE SYSTEM SHALL run install, lint, typecheck, test and build on GitHub Actions.
- **REQ-CI-002** WHEN any CI step fails THE SYSTEM SHALL mark the check as failed.
- **REQ-CI-003** THE SYSTEM SHALL run CI with the same Node.js and pnpm versions as declared in the repository.

### Repository

- **REQ-REPO-020** THE SYSTEM SHALL include an MIT `LICENSE` file.
- **REQ-REPO-021** THE SYSTEM SHALL include a README with a one-paragraph project description, prerequisites and the setup and quality-gate commands. (The portfolio-grade README is written once there is something to show.)

## Non-functional requirements

- **NFR-REPO-001** Every dependency SHALL be pinned to an exact version (no `^`/`~` ranges); `pnpm-lock.yaml` SHALL be committed.
- **NFR-REPO-002** The Node.js version SHALL be declared once in the repository and the pnpm version SHALL be declared via the `packageManager` field.
- **NFR-REPO-003** All workspace packages SHALL share one strict TypeScript base configuration; no package may weaken `strict`.
- **NFR-REPO-004** Tool choices SHALL be the latest stable versions available at implementation time; TypeScript 7 SHALL be used only if Biome, Vitest, Next.js and Turborepo work with it (verified in design), otherwise the latest supported TypeScript.
- **NFR-REPO-005** CI on a cache-cold run of this feature SHALL finish in under 5 minutes.
- **NFR-REPO-006** The foundation SHALL add no tooling beyond what these requirements need (constitution §5).

## Out of scope

- Any app (`test-shop`, `mock-api`, `dashboard`) and the packages `runner`, `cli`, `db` — later features.
- Docker and `docker-compose.yml` — feature 003.
- Playwright and the CI smoke run — features 003 / 007.
- Git hooks (Husky, lint-staged) and commit-message linting (commitlint): CI is the single gate; Conventional Commits are followed by convention.
- Automated dependency updates (Renovate, Dependabot): conflicts with the frozen toolchain rule (constitution §2.11).
- Release automation, package publishing, changelogs.
- Remote Turborepo cache.
- Portfolio-grade README (screenshots, methodology) — after the dashboard exists.
