# 008 — Generic URL mode: design

Implements [requirements.md](requirements.md).

## Modules

```
packages/core/src/schemas.ts      UrlExperimentConfigSchema, UrlMeasurementSchema, UrlResultSchema
packages/runner/src/plan.ts       rounds(): the seeded per-round shuffle, shared by plan() and the URL plan
packages/runner/src/measure.ts    steps() takes the ready check and the optional interaction; measureUrl()
packages/runner/src/urls.ts       runUrls(): plan, measure, write the result
packages/cli/src/urls.ts          argument parsing, summary table
```

## Implementation decisions

| #   | Decision                                                                                                                                                            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Flags instead of a config file: a one-line command is what someone trying the tool on their own site needs; experiments keep their typed config files.              |
| D2  | Ready = `load` event + 2xx + first LCP candidate + 1 s settle. Network idle is unreliable on third-party pages (analytics, long polling); the settle is a shortcut. |
| D3  | No INP: clicking an unknown element could navigate away or change state. Recorded as `null`.                                                                        |
| D4  | Environment = versions, CPU calibration and the machine running the browser (no git or Docker metadata): URL mode measures other people's sites, not this repo.     |
| D5  | No resume: URL runs are short; an interrupted run is started again.                                                                                                 |
