# 001 — Monorepo foundation: tasks

Implements [design.md](design.md). One task = one or more small Conventional Commits on `feat/001-monorepo-foundation`.
The tracer bullet (install → lint → typecheck → test → build, green in CI) is complete after T4.

## T1 — Root workspace skeleton

- [x] **Requirements:** REQ-REPO-001, REQ-REPO-003, NFR-REPO-001, NFR-REPO-002
- **Depends on:** —
- **Work:** install pnpm globally (prerequisite, ADR-002); add `.nvmrc`, `.gitignore`, root `package.json`
  (`private`, `packageManager: pnpm@12.26.0`, script stubs), `pnpm-workspace.yaml` (globs, `savePrefix: ""`, catalog);
  add `turbo` as an exact root dev dependency; commit `pnpm-lock.yaml`.
- **Done when:** a fresh `pnpm install` succeeds and leaves the lockfile unchanged.
- **Verify:**
  - `pnpm -v` inside the repo prints `12.26.0`
  - `pnpm install --frozen-lockfile` exits 0
  - `grep -E '"[~^]' package.json` finds nothing

## T2 — TypeScript base, `@renderbench/core`, Turborepo tasks

- [x] **Requirements:** REQ-REPO-002, REQ-REPO-012, REQ-REPO-013, REQ-REPO-014, REQ-REPO-015, NFR-REPO-003, NFR-REPO-004
- **Depends on:** T1
- **Work:** `tsconfig.base.json`; `packages/core` (`package.json` with `exports`, `tsconfig.json`, empty `src/index.ts`,
  `src/index.test.ts` importing `@renderbench/core` by name); `turbo.json` with `transit`, `typecheck`, `test`, `build`;
  root scripts `typecheck`, `test`, `build`; `typescript`, `vitest`, `@types/node` via `catalog:`.
- **Done when:** all three gates pass; a deliberate type error makes `pnpm typecheck` fail (then reverted).
- **Verify:**
  - `pnpm typecheck && pnpm test && pnpm build` exit 0
  - running `pnpm typecheck` a second time reports a full Turbo cache hit
  - temporarily adding `const x: number = "a";` to `src/index.ts` makes `pnpm typecheck` exit non-zero

## T3 — Biome lint and format

- [x] **Requirements:** REQ-REPO-010, REQ-REPO-011
- **Depends on:** T1
- **Work:** add `@biomejs/biome` (exact) at the root, `biome.json` (defaults, VCS ignore on), scripts `lint` and `format`;
  format the repo once.
- **Done when:** `pnpm lint` is clean on the repository.
- **Verify:**
  - `pnpm lint` exits 0
  - a temporary mis-indented line makes `pnpm lint` exit non-zero, and `pnpm format` fixes it

## T4 — CI workflow (tracer bullet complete)

- [x] **Requirements:** REQ-CI-001, REQ-CI-002, REQ-CI-003, NFR-REPO-005
- **Depends on:** T2, T3
- **Work:** `.github/workflows/ci.yml` per design (SHA-pinned actions, `.nvmrc`, `packageManager`, frozen lockfile,
  lint → typecheck → test → build, `contents: read`, concurrency); push the branch and open the PR.
- **Done when:** the PR's CI check is green.
- **Verify:**
  - `gh pr checks` shows the CI job passing
  - the job's duration is under 5 minutes
  - REQ-CI-002 holds by construction: every step is a plain command, and no step uses `continue-on-error`

## T5 — LICENSE and README

- [x] **Requirements:** REQ-REPO-020, REQ-REPO-021, REQ-REPO-003
- **Depends on:** T4
- **Work:** MIT `LICENSE`; replace the stub `README.md` (UTF-8) with a description, prerequisites (Node 26.14.0, pnpm)
  and the setup and gate commands.
- **Done when:** following the README on a fresh clone works.
- **Verify:** clone the branch into a temporary directory, run the README commands literally; all exit 0.

## T6 — Close the feature

- [x] **Requirements:** constitution §5.5
- **Depends on:** T5
- **Work:** collect `ponytail:` markers (`ponytail-debt` skill if available, else `grep -rn "ponytail:"`), fill
  "Known shortcuts" below; tick all checkboxes; mark the PR ready for review.
- **Done when:** CI is green and this file is complete.
- **Verify:** `gh pr checks` green; the shortcut search output matches the section below.

## Known shortcuts

No `ponytail:` / `shortcut:` markers in code (scan on 2026-12-04; the only hit is the convention itself in `specs/constitution.md`).

Deferred verification (not a code shortcut): ADR-003 assumes Node type stripping works for workspace packages linked by pnpm — verify in feature 003.
