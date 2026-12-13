# 010 — One-command dashboard and experiments: requirements

Owner's request (2026-12-13): "one command starts everything needed to open the dashboard, another command runs the
experiments and at the end saves the result in the right places with the right date".

- **REQ-OC-001** `pnpm dashboard` SHALL start Postgres and the dashboard in Docker (migrations applied on start), detached
  from the terminal, restarting with Docker, with the database on a named volume; it SHALL wait until both are healthy.
- **REQ-OC-002** `pnpm experiment <file> [--strict]` SHALL resume the newest unfinished run of the experiment or start a
  new one, then write the report next to the result and upload the result to the local dashboard, starting it if needed.
- **REQ-OC-003** WHEN the run does not finish THE SYSTEM SHALL keep the measurements, upload nothing and say that the
  same command resumes it.
- **REQ-OC-004** The dashboard and database SHALL run on cores 0-1, away from the measured services.

Decisions: the dashboard image uses `next start` from the workspace image (no standalone output, D1); the local upload
token defaults to `local-token` and the ports bind to 127.0.0.1 only (D2); `pnpm bench` stays as the lower-level command
(D3). Verified 2026-12-13: `pnpm dashboard` healthy, `pnpm experiment experiments/smoke.ts` → result, report and upload.
