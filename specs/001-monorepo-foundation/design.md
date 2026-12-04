# 001 — Monorepo foundation: design

Implements [requirements.md](requirements.md). Versions were checked against the npm registry and GitHub on 2026-12-04.

## Toolchain

| Tool                     | Version                 | Why it is here                            | Requirements                     |
| ------------------------ | ----------------------- | ----------------------------------------- | -------------------------------- |
| Node.js                  | 26.14.0 (Active LTS)    | runtime; matches the developer machine    | NFR-REPO-002                     |
| pnpm                     | 12.26.0                 | workspaces, lockfile, catalogs            | REQ-REPO-001, -003               |
| Turborepo (`turbo`)      | 2.11.13                 | task orchestration and local cache        | REQ-REPO-001, -015               |
| TypeScript               | 7.0.2 (native compiler) | typecheck                                 | REQ-REPO-012, NFR-REPO-003, -004 |
| Biome (`@biomejs/biome`) | 2.6.10                  | lint + format in one tool                 | REQ-REPO-010, -011               |
| Vitest                   | 5.1.2                   | unit tests                                | REQ-REPO-013                     |
| `@types/node`            | 26.6.11                 | Node types for tests and later the runner | REQ-REPO-012                     |

No other dependency is added (NFR-REPO-006).

## Repository layout

```
.github/workflows/ci.yml
.gitignore
.nvmrc                  # "26.14.0" — the single source of the Node version
biome.json
LICENSE                 # MIT
package.json            # private root: packageManager, scripts, root-only tools
pnpm-workspace.yaml     # workspace globs, catalog, pinning settings
README.md
tsconfig.base.json
turbo.json
packages/core/
  package.json          # @renderbench/core
  tsconfig.json         # extends ../../tsconfig.base.json
  src/index.ts
  src/index.test.ts
```

`apps/` is created by feature 002; the workspace glob already includes it.

## Commands (root `package.json`)

| Script           | Runs                                                                     | Requirement  |
| ---------------- | ------------------------------------------------------------------------ | ------------ |
| `pnpm lint`      | `biome check .` (lint + format check + import order)                     | REQ-REPO-010 |
| `pnpm format`    | `biome check --write .`                                                  | REQ-REPO-011 |
| `pnpm typecheck` | `turbo run typecheck` → per package `tsc --noEmit`                       | REQ-REPO-012 |
| `pnpm test`      | `turbo run test` → per package `vitest run --no-fsModuleCache` (ADR-007) | REQ-REPO-013 |
| `pnpm build`     | `turbo run build` (no package has a build step yet)                      | REQ-REPO-014 |

## Key configuration

**`tsconfig.base.json`** (NFR-REPO-003): `strict`, `noUncheckedIndexedAccess` (statistics code indexes arrays a lot),
`module`/`moduleResolution: "nodenext"`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `allowImportingTsExtensions`,
`noEmit`, `skipLibCheck`, `target: "es2024"`. Package configs only add `include` and `types`; none may override `strict`.

**`pnpm-workspace.yaml`** (NFR-REPO-001): `packages: [apps/*, packages/*]`; `savePrefix: ""` so `pnpm add` writes exact
versions; a `catalog:` holding the versions of tools that several packages use (`typescript`, `vitest`, `@types/node`).
Packages reference them as `"typescript": "catalog:"`, so each version lives in exactly one place.

**`turbo.json`** (REQ-REPO-015): tasks `typecheck` and `test` depend on a `transit` task (`"dependsOn": ["^transit"]`),
the pattern Turborepo documents for tasks that need no outputs from dependencies but must re-run when a dependency changes.
`build` uses `"dependsOn": ["^build"]` with `outputs` declared per app when apps appear.

**`biome.json`**: Biome defaults for formatting and recommended lint rules; VCS integration on so `.gitignore` is respected.
No custom rules until a real need appears.

**`packages/core/package.json`**: `"type": "module"`, `"exports": { ".": "./src/index.ts" }`, scripts `typecheck`, `test`.
`src/index.ts` is an empty module (`export {};`). `src/index.test.ts` imports the package **by its name**
(`@renderbench/core`, via package self-reference), which verifies the `exports` wiring every later consumer relies on.

## CI (`.github/workflows/ci.yml`)

Triggers: `pull_request` to `main`, `push` to `main` (REQ-CI-001). One job on `ubuntu-latest`, `permissions: contents: read`,
`concurrency` cancelling superseded runs of the same ref.

Steps: checkout → `pnpm/action-setup` (version read from `packageManager`) → `actions/setup-node`
(`node-version-file: .nvmrc`, pnpm store cache) → `pnpm install --frozen-lockfile` → `pnpm lint` → `pnpm typecheck` →
`pnpm test` → `pnpm build`. Any non-zero exit fails the check (REQ-CI-002). Node and pnpm come from the same files the
developer uses (REQ-CI-003).

Actions are pinned to full commit SHAs with the version in a comment:
`actions/checkout@3d3c42e5… # v7.0.1`, `actions/setup-node@8fccf151… # v7.2.0`, `pnpm/action-setup@73e46992… # v6.1.1`.

## Decisions (ADRs)

### ADR-001 — TypeScript 7 (native compiler)

- **Context:** NFR-REPO-004 allows TS 7 only if the other tools work with it. TS 7 ships a native `tsc` and no longer exposes
  the classic JS compiler API (its main export is only `version`; the new API is under `typescript/unstable/*`).
- **Findings:** Next.js 16.5 detects a missing JS API and runs type checking through the `tsc` CLI
  (`dist/lib/typescript/runTypeScriptCli.js`, with explicit TS 7 handling). Vitest, Biome and Turborepo do not use the
  TypeScript compiler.
- **Decision:** use TypeScript 7.0.2.
- **Consequences:** tools that need the classic TS API (typescript-eslint, ts-node, some codegen) are excluded. Biome
  already replaces typescript-eslint. If a later feature needs such a tool, that feature revisits this ADR.

### ADR-002 — pnpm without Corepack

- **Context:** Phase 0 assumed Corepack, but Node.js stopped bundling Corepack from version 25; Node 26 has no `corepack`
  command (verified locally).
- **Decision:** the developer installs pnpm once (`npm install -g pnpm`). The `packageManager` field pins `pnpm@12.26.0`;
  pnpm switches itself to that version (`managePackageManagerVersions`, on by default). CI reads the same field via
  `pnpm/action-setup`.
- **Consequences:** one manual prerequisite, documented in the README. No extra tool (installing Corepack from npm would
  add one).

### ADR-003 — Source-only internal packages (no build step)

- **Context:** packages must be consumable by Vitest, by Next.js apps and later by the Node-based runner and CLI.
- **Decision:** internal packages export their TypeScript sources directly (`exports` → `./src/index.ts`). Vitest
  transpiles them itself; Next.js apps will list them in `transpilePackages`; Node 26 runs them through built-in type
  stripping. `erasableSyntaxOnly` keeps sources compatible with type stripping (no `enum`, no parameter properties,
  no `namespace`).
- **Consequences:** no `dist/`, no watch builds, no source maps to manage. Imports between files use `.ts` extensions.
- **Risk:** Node refuses type stripping for files inside `node_modules`. pnpm links workspace packages via symlinks and
  Node resolves real paths by default, so this should not apply — to be verified when the runner exists (feature 003).

### ADR-004 — Biome runs once from the root

- **Decision:** `biome check .` at the root instead of a per-package `lint` task through Turborepo.
- **Why:** Biome checks the whole repo in well under a second; per-package tasks would add config and gain nothing.
- **Consequences:** lint is not Turbo-cached (REQ-REPO-015 is met by typecheck, test and build).

### ADR-005 — Exact pins and a pnpm catalog

- **Decision:** exact versions everywhere (`savePrefix: ""`), shared tool versions in one catalog, lockfile committed,
  `--frozen-lockfile` in CI. No Renovate/Dependabot (requirements "Out of scope").
- **Why:** constitution §2.11 and §4.1 — a measurement series must be reproducible with the identical toolchain.

### ADR-006 — GitHub Actions pinned to commit SHAs

- **Why:** a tag can be moved; a SHA cannot. Same reproducibility argument as ADR-005, plus supply-chain safety.

### ADR-007 — Vitest file-system module cache disabled _(added during T2, approved 2026-12-04)_

- **Context:** Vitest 5 enables `fsModuleCache` by default. Its key does not cover a package's `exports` field: after
  `exports` was deliberately broken, the self-reference test still passed from the cache, and Turborepo then cached that
  false green.
- **Decision:** every package's test script is `vitest run --no-fsModuleCache`.
- **Consequences:** slightly slower cold test starts. Test results stay cached by Turborepo, whose hash does include
  `package.json` (REQ-REPO-015).

## Spec changes (approved 2026-12-04, applied to requirements.md)

- **NFR-REPO-002:** replace "…via the `packageManager` field (Corepack)." with "…via the `packageManager` field."
  (reason: ADR-002).
- **REQ-REPO-015:** replace "WHEN a gate runs…" with "WHEN typecheck, test or build runs…" (reason: ADR-004).

## Risks

| Risk                                                  | Impact                               | Mitigation                                                                   |
| ----------------------------------------------------- | ------------------------------------ | ---------------------------------------------------------------------------- |
| TS 7 is new; a later tool may need the classic TS API | that tool cannot be used             | ADR-001 is revisited by the feature that needs it; TS 5.x remains a fallback |
| Node type stripping with workspace symlinks (ADR-003) | runner cannot import `core` directly | verify in 003; fallback is a `tsc`-free bundle step only for runner/cli      |
| pnpm 12 settings differ from older docs               | config silently ignored              | tasks verify each setting with a command (exact pins, frozen lockfile)       |
