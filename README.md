# renderbench

An open-source benchmark that compares Next.js rendering strategies (CSR, SSR, SSG, ISR, RSC streaming, PPR) for
performance. It builds one test shop per strategy with identical UI, measures it in a controlled, containerised browser
under throttled network and CPU, and reports Core Web Vitals with sound statistics. It is the research instrument of a
master's thesis on rendering strategies in Next.js.

Specifications live in [`specs/`](specs/); the project rules are in [`specs/constitution.md`](specs/constitution.md).

## Quick start

Requires Docker, Node.js 26 and pnpm. Run `pnpm install` once, then:

```sh
pnpm dashboard                              # Postgres + dashboard in Docker → http://localhost:3002
pnpm experiment experiments/smoke.ts        # measure → result → report → upload to the dashboard
```

`pnpm dashboard` starts two containers, and they keep running until you stop them. They come back up whenever Docker
starts. The database lives on a Docker volume. Stop them with `docker compose --profile db stop`.

`pnpm experiment <file>` does the whole series in one command:

1. It measures the series in the pinned Docker environment. When the same experiment has an unfinished run, it resumes
   that run, so after an interruption you simply run the command again. A resume is refused when the commit or the images
   have changed: a series must be measured on identical code. In that case `--fresh` starts over and keeps the old
   partial file as `.abandoned.jsonl`.
2. It writes `results/<UTC stamp>-<name>.json` and the report folder `results/<UTC stamp>-<name>-report/`.
3. It uploads the result to the local dashboard, starting the dashboard first if it is not running.

Experiments: `smoke` (~1 min), `demo` (~20 min) and the thesis series (~23 h in total).

The thesis series is split into six parts of about 3–4 hours, so it can be measured over several days:

```sh
pnpm experiment experiments/thesis    # shows which parts are done and runs the next one
```

Run the same command again whenever you have time for the next part; an interrupted part resumes. Every part measures
all six strategies together and differs only in its conditions (network, CPU slowdown, cache mode), so strategies are
always compared within one session. The parts together are exactly the full design in `experiments/thesis.ts`, which a
test checks.

| Part                    | Conditions                                      | Time      |
| ----------------------- | ----------------------------------------------- | --------- |
| `thesis-1-none`         | no throttling, CPU 1× and 4×                    | ~3 h      |
| `thesis-2-fast-4g`      | Fast 4G, CPU 1× and 4×                          | ~3.5 h    |
| `thesis-3` … `thesis-6` | Slow 3G, one CPU slowdown × one cache mode each | ~4 h each |

## How it works

```mermaid
flowchart LR
  exp["experiments/*.ts<br/>(experiment definition)"] --> runner
  subgraph docker["Docker, each service on its own CPU cores"]
    runner["runner<br/>Playwright + Chromium<br/>CDP throttling, web-vitals"]
    shop["test-shop<br/>CSR · SSR · SSG · ISR · RSC"]
    ppr["test-shop-ppr<br/>PPR"]
    api["mock-api<br/>controlled latency"]
    runner --> shop & ppr
    shop & ppr --> api
  end
  runner --> result["results/&lt;stamp&gt;-&lt;name&gt;.json"]
  result --> report["rbench report<br/>Markdown, HTML, CSV"]
  result --> upload["rbench upload"] --> db[(Postgres)] --> dash["dashboard<br/>Next.js, read-only"]
  dash -- "download" --> result
```

- **One test object.** The same shop is built once per strategy; only the rendering differs. PPR needs a separate build
  because it is a project-wide Next.js setting.
- **Controlled conditions.** Network profile, CPU slowdown, API latency and cache mode are the experiment's dimensions;
  every combination is measured in a fresh browser context, in a seeded random order per round, after warm-up rounds.
- **One result file.** Everything downstream (report, upload, dashboard, download) reads or reproduces the same
  schema-validated JSON, which records the environment (commit, image IDs, versions, CPU calibration) next to the data.
- **Statistics that fit load times.** Medians with bootstrap confidence intervals, Kruskal–Wallis, Mann–Whitney U with
  Holm correction and Cliff's delta, checked against SciPy.

The full method, the metric thresholds and the known limitations are on the dashboard's Methodology page
([`apps/dashboard/app/methodology/page.tsx`](apps/dashboard/app/methodology/page.tsx)); the decisions behind each part
are in the `design.md` and `requirements.md` files under [`specs/`](specs/).

## Prerequisites

- Node.js 26.14.0 (see [`.nvmrc`](.nvmrc))
- pnpm — install once with `npm install -g pnpm`; the repository pins the exact version in `package.json`
  and pnpm switches to it automatically

## Setup

```sh
pnpm install
```

## Commands

| Command          | What it does                                |
| ---------------- | ------------------------------------------- |
| `pnpm lint`      | Lint and check formatting (Biome)           |
| `pnpm format`    | Apply formatting and safe fixes (Biome)     |
| `pnpm typecheck` | Typecheck all packages (TypeScript, strict) |
| `pnpm test`      | Run all unit tests (Vitest)                 |
| `pnpm build`     | Build all packages that have a build step   |

## Test shop

The system under test is a small shop rendered with six strategies from the same components
([spec](specs/002-test-shop/requirements.md)):

```sh
pnpm build   # builds both shops; the mock API runs in-process to prerender pages
pnpm start   # mock API :4000, test shop :3000, PPR shop :3001
```

| Strategy      | URL                                 |
| ------------- | ----------------------------------- |
| CSR           | http://localhost:3000/csr           |
| SSR           | http://localhost:3000/ssr           |
| SSG           | http://localhost:3000/ssg           |
| ISR           | http://localhost:3000/isr           |
| RSC streaming | http://localhost:3000/rsc-streaming |
| PPR           | http://localhost:3001/ppr           |

Set the mock API's response latency (applies to every data request, no jitter):

```sh
curl -X PUT -d '{"latencyMs":300}' http://localhost:4000/__control
```

## Running experiments

Measurements run only inside Docker (Linux timers, pinned CPUs); never on a Windows or macOS host directly. Docker with
at least 11 CPUs available to it is needed for the default CPU sets (see `docker-compose.yml`).

```sh
pnpm bench experiments/smoke.ts          # every strategy and page once, ~1 min after the images are built
pnpm bench experiments/thesis.ts         # the full thesis series in one go (576 combinations × 33 rounds, ~23 h)
pnpm bench experiments/thesis.ts --resume results/<file>.partial.jsonl   # continue an interrupted run
pnpm bench check                         # identical content across strategies + throttling in effect
```

`pnpm bench` builds the images, starts `mock-api`, `test-shop` and `test-shop-ppr`, collects environment metadata
(commit, Docker limits, host), runs the experiment in the `runner` container (Playwright + Chromium) and stops the stack.
Results land in `results/<UTC time>-<name>.json` (never committed). While running, every finished measurement is
appended to `results/…partial.jsonl`; pass it to `--resume` after a crash. `--strict` exits non-zero if any
measurement failed.

An experiment is a TypeScript file:

```ts
import { defineExperiment } from "@renderbench/runner";

export default defineExperiment({
	name: "my-experiment",
	strategies: ["ssr", "ppr"],
	pages: ["list", "product"],
	networkProfiles: ["none", "fast-4g"],
	cpuSlowdowns: [1, 4],
	latenciesMs: [0, 300],
	cacheModes: ["cold"],
	repetitions: 10,
	warmupRounds: 1,
});
```

Each measurement records LCP, CLS, FCP and TTFB, INP on the product page, and Total Blocking Time (TBT). TBT is counted
the way Lighthouse counts it, from long tasks between FCP and idle. Idle means the load event has ended and no long task
has run for 500 ms. This includes hydration that runs after the content is shown. The interaction for INP happens only
after idle. The method is described in [specs/003-runner/design.md](specs/003-runner/design.md) and
[specs/009-tbt/design.md](specs/009-tbt/design.md).

## Measuring your own pages

The generic URL mode measures any `http(s)` pages, not just this repo's test shop. It uses the same methodology:

- warm-up rounds and a seeded random order in each round,
- a fresh browser context for every load,
- CDP network and CPU throttling,
- the same web-vitals instrumentation.

```sh
pnpm urls https://example.com/ https://example.com/about --network none --network fast-4g --repetitions 10
# or inside the pinned runner image (no test shop needed):
docker compose --profile runner run --rm --no-deps runner urls https://example.com/ --network slow-3g
```

Flags you can repeat: `--network none|fast-4g|slow-3g`, `--cpu <slowdown>`, `--cache cold|warm`. Single-value flags:
`--repetitions` (default 5), `--warmup` (default 1), `--seed` and `--name`.

The command prints the median and IQR of LCP, FCP, TTFB and CLS for each URL and condition. It also writes
`results/<stamp>-<name>.json` (`kind: "urls"`).

A page counts as loaded when:

- the `load` event fired and the response was 2xx,
- the first LCP candidate was reported,
- 1 s more has passed.

INP is not measured, because a scripted click on an unknown page could navigate away. On the host, the first run needs
`pnpm --filter @renderbench/runner exec playwright install chromium`.

## Reports

```sh
pnpm report results/<file>.json            # writes results/<file>-report/{report.md,report.html,measurements.csv}
pnpm report results/<file>.json --out dir  # choose the output directory (must not exist yet)
```

For every condition (page × network × CPU × API latency × cache) and metric, the report lists per strategy n, failed
loads, median with a bootstrap 95 % confidence interval, p75 and IQR, then a Kruskal–Wallis test and pairwise
Mann–Whitney U tests (Holm-corrected) with Cliff's delta. A "How to read this report" section explains each number in
plain language. `measurements.csv` holds every raw measurement for analysis in R, Python or a spreadsheet. The
statistics are checked against SciPy ([packages/core/scripts/reference-stats.py](packages/core/scripts/reference-stats.py)).

## Build analysis

```sh
pnpm bench build-stats   # writes results/<UTC time>-build-stats.json and prints a summary table
```

For every strategy and page it records the JavaScript the browser downloads during a cold load of the Docker production
build (files, transferred and decoded bytes) and the client components (`"use client"`) the server-rendered page
references in its RSC payload, split into project and framework components.

## Database and upload

Results are measured locally and published to the dashboard's database. The dashboard (`apps/dashboard`) exposes
`POST /api/experiments` and `POST /api/build-stats`, protected by a bearer token; bodies are gzip-compressed JSON
validated against the same Zod schemas as the runner. Uploading the same file twice is rejected (409).

```sh
docker compose --profile db up -d --wait postgres                       # local Postgres 18
export DATABASE_URL=postgres://renderbench:renderbench@127.0.0.1:5432/renderbench
pnpm --filter @renderbench/db migrate                                   # apply Drizzle migrations
UPLOAD_TOKEN=local-token pnpm --filter @renderbench/dashboard dev       # dashboard on :3002
RB_UPLOAD_URL=http://localhost:3002 RB_UPLOAD_TOKEN=local-token pnpm upload results/<file>.json
```

The database integration tests empty their tables, so they run only against a separate database:

```sh
docker compose exec postgres createdb -U renderbench renderbench_test
TEST_DATABASE_URL=postgres://renderbench:renderbench@127.0.0.1:5432/renderbench_test pnpm test
```

Hosted setup (needs your accounts): create a Supabase (or Neon) Postgres, run the migrations against it, deploy
`apps/dashboard` to Vercel with `DATABASE_URL` (Supabase transaction pooler URL) and a long random `UPLOAD_TOKEN`,
then upload with `RB_UPLOAD_URL=https://<your-dashboard>`.

## Dashboard

The dashboard is public and read-only. Its pages are server-rendered HTML with inline SVG: no chart library, and none of
our own client JavaScript. Filters are plain GET forms, so every view has its own URL.

- **Experiments** (`/`): every uploaded series, with warnings for dirty working trees and resumed runs.
- **Experiment** (`/experiments/<id>`):
  - Choose a page, metric, CPU slowdown, API latency and cache mode.
  - A heatmap shows strategy × network profile. Each cell's colour is the median divided by the fastest strategy's
    median for that network; the cell's number is the absolute median.
  - Box plots per network profile, with Tukey whiskers and outliers. Dashed lines mark the web.dev limits for Good and
    Poor.
  - An explanation of the selected metric: what it measures and why it differs between strategies.
  - Findings in plain language for each network profile: the fastest strategy, how much slower the others are, effect
    sizes, and Holm-corrected tests.
  - A rating for each heatmap cell: the 75th percentile is rated Good, Needs improvement or Poor, the way PageSpeed
    Insights rates field data.
  - Loading milestones (TTFB → FCP → LCP, plus TBT) for each strategy, in the manner of a WebPageTest filmstrip.
- **Compare** (`/compare`): every combination measured in both experiments. Shows the medians and their relative change,
  the Mann–Whitney U test with Holm correction, and Cliff's delta.
- **Build** (`/build`): JS transferred per strategy route and the project client components, from the latest
  `build-stats` upload.
- **Methodology** (`/methodology`): the test object, the conditions, one measurement step by step, the metrics with their
  thresholds, the statistics and the known limitations.
- **Downloads**: every experiment page links its result file (`result.json`, the same JSON the runner wrote, ready for
  `rbench report`) and its measurements as CSV.

Every chart has a table view and a text alternative. Light and dark themes use colour steps that pass the palette
validator. The CI e2e job uploads its own smoke run and runs `pnpm --filter @renderbench/dashboard e2e` against the
dashboard.

![Experiment page: heatmap and box plots](docs/dashboard-experiment.png)

![Compare page: two experiments side by side with a verdict per combination](docs/dashboard-compare.png)

## License

[MIT](LICENSE)
