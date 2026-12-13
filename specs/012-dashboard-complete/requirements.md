# 012 — Complete dashboard: requirements

Owner's request (2026-12-13): extend the application in line with its goals, so it is a fully working application rather
than an MVP. The dashboard is where the thesis results are read and shared, so it must hand out the raw data and explain
the method on its own, without the repository.

## Requirements

- **REQ-DC-001** The experiment page SHALL offer the experiment for download as a result file (schema version 1) that
  `rbench report` accepts, rebuilt from the database and validated against the schema before it is sent.
- **REQ-DC-002** The experiment page SHALL offer the measurements as CSV, the same columns as `rbench report` writes.
- **REQ-DC-003** Downloads SHALL be named `<UTC stamp>-<name>` like the runner's files, and an unknown id SHALL return 404.
- **REQ-DC-004** A Methodology page SHALL describe the test object, the conditions, one measurement step by step, the
  metrics with their thresholds and sources, the statistics, and the known limitations (including D7 of 003).
- **REQ-DC-005** The home page SHALL say what each part of the dashboard is for.
- **REQ-DC-006** The comparison table SHALL list rows grouped by condition, then by strategy.

## Implementation decisions

- **D1** `toCsv` moves from the CLI to `@renderbench/core`, so the dashboard and `rbench report` share one CSV writer.
- **D2** The JSON download is the result file itself, not a new API format: one format for archive, report and upload.
  Verified 2026-12-13: the downloads of three uploaded experiments are identical to the files the runner wrote; the only
  difference is `tbt: null` added to a file from before 009, which is the schema default for that file anyway.
- **D3** The metric table on the Methodology page reads `METRIC_INFO`, so thresholds have one source.
- **D4** Route handlers (`/experiments/<id>/result.json`, `/experiments/<id>/measurements.csv`) are dynamic and read-only
  (NFR-DASH-003); the e2e smoke test checks both, their 404, and the Methodology page.
