# 006 — Database and upload: design

Implements [requirements.md](requirements.md).

## Packages

```
packages/db/           @renderbench/db: Drizzle schema, migrations (drizzle-kit), client, saveExperiment, saveBuildStats
apps/dashboard/        Next.js app (port 3002): route handlers /api/experiments, /api/build-stats; UI in 007
packages/cli/src/upload.ts   `rbench upload`
```

Dependencies: `drizzle-orm@0.45.4`, `drizzle-kit@0.31.11` (dev), `postgres@4.3.0` (postgres.js: no native bindings,
works on Vercel functions). Image `postgres:18.7-alpine` pinned by digest.

## Schema

| Table                                | Columns                                                                                                                                                                     |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `experiments`                        | `id` uuid PK, `content_hash` unique, `name`, `seed` bigint, `started_at`, `finished_at`, `uploaded_at`, `config` jsonb, `environment` jsonb, `interruptions` jsonb          |
| `runs`                               | `id` uuid PK, `experiment_id` FK (cascade), `strategy`, `page`, `network_profile`, `cpu_slowdown` double, `latency_ms`, `cache_mode`; unique per experiment and combination |
| `measurements`                       | `id` bigserial PK, `run_id` FK (cascade), `index`, `round`, `position`, `started_at`, `duration_ms`, `lcp`, `cls`, `fcp`, `ttfb`, `inp` (double, nullable), `error`         |
| `build_stats`                        | `id` uuid PK, `content_hash` unique, `created_at`, `uploaded_at`, `environment` jsonb, `routes` jsonb                                                                       |
| `run_aggregates` (materialized view) | `run_id`, `experiment_id`, `metric`, `n`, `median`, `p75`, `iqr` (`percentile_cont`, the same interpolation as core)                                                        |

## Upload flow

`Authorization` checked first (SHA-256 of both tokens compared with `timingSafeEqual`) → body read with a byte cap →
`DecompressionStream("gzip")` with a cap on decompressed bytes → `JSON.parse` → Zod → hash of `JSON.stringify` of the
parsed value → transaction (insert experiment, runs, measurements in batches of 1000) → `REFRESH MATERIALIZED VIEW
CONCURRENTLY run_aggregates` → 201 `{ id }`. A unique-violation on `content_hash` becomes 409.

## Implementation decisions

| #   | Decision                                                                                                                                              |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Gzip bodies: a thesis result is ~8 MB of JSON, above Vercel's 4.5 MB request limit; compressed it is well below.                                      |
| D2  | `build_stats` keeps routes as one jsonb column (one row per build): the dashboard always reads a whole build.                                         |
| D3  | Upload logic lives in `packages/db` and a plain `Request → Response` handler in the dashboard, so integration tests call it without starting Next.js. |
| D4  | Integration tests need `DATABASE_URL`; they are skipped (with a visible note) when it is missing locally, and always run in CI (Postgres service).    |
| D5  | Provisioning Supabase and Vercel needs the owner's accounts: documented in the README, not automated.                                                 |
