# 006 — Database and upload: requirements

Stores result files from 003 and build statistics from 005 in Postgres so the public dashboard (007) can show them.
Measurement stays local; only finished, validated files are uploaded (master prompt: "measurement and presentation are
separated", "the runner never runs in the cloud").

Approval: written on 2026-12-11 under the owner's instruction to proceed without approval gates; decisions are logged in
[design.md](design.md#implementation-decisions).

## Functional requirements

- **REQ-DB-001** THE SYSTEM SHALL provide a Postgres schema managed with Drizzle migrations with the tables
  `experiments`, `runs` (one per experiment × combination), `measurements` and `build_stats`.
- **REQ-DB-002** THE SYSTEM SHALL provide a materialized view with n, median, p75 and IQR per run and metric, refreshed
  after every upload.
- **REQ-UP-001** THE SYSTEM SHALL accept `POST /api/experiments` (result file) and `POST /api/build-stats` (build stats
  file) in the dashboard app, with a gzip-compressed JSON body.
- **REQ-UP-002** WHEN the request has no valid `Authorization: Bearer <token>` matching `UPLOAD_TOKEN` THE SYSTEM SHALL
  answer 401 and store nothing; the comparison is constant-time.
- **REQ-UP-003** WHEN the body is not valid gzip, not JSON, larger than the limits (10 MB compressed, 100 MB
  decompressed) or not valid against the shared schema THE SYSTEM SHALL answer 400 or 413 with the problems and store
  nothing.
- **REQ-UP-004** WHEN the same file is uploaded twice THE SYSTEM SHALL answer 409 and keep one copy (identity: SHA-256
  of the canonical JSON).
- **REQ-UP-005** THE SYSTEM SHALL store an upload in one transaction: either everything or nothing.
- **REQ-UP-006** THE SYSTEM SHALL provide `rbench upload <file>` (`pnpm upload`), which detects the file type, gzips it,
  sends it to `RB_UPLOAD_URL` with `RB_UPLOAD_TOKEN`, and exits non-zero on any non-2xx answer.
- **REQ-ENV-010** THE SYSTEM SHALL add a pinned `postgres` service to `docker-compose.yml` for local use.

## Non-functional requirements

- **NFR-DB-001** Integration tests run the upload handler against a real Postgres (CI service container).
- **NFR-DB-002** New dependencies limited to `drizzle-orm`, `drizzle-kit` (dev) and the `postgres` driver.

## Out of scope

- Deleting or editing uploads, user accounts, provisioning Supabase/Vercel (needs the owner's accounts; documented).
