# 009 — Total Blocking Time: requirements

Master prompt: "optionally Lighthouse (TBT)". TBT measures main-thread blocking during loading, the cost that separates
client-heavy strategies (CSR, hydration) from server-rendered ones and that LCP alone does not show.

Approval: written on 2026-12-11 under the owner's instruction to finish the application without approval gates;
decisions are logged in [design.md](design.md#implementation-decisions).

## Functional requirements

- **REQ-TBT-001** THE SYSTEM SHALL record TBT for every measurement (experiments and URL mode): the sum over long tasks
  of their part after FCP beyond 50 ms, from FCP until the page is idle.
- **REQ-TBT-002** THE SYSTEM SHALL consider a page idle when its load event has ended and no long task ended in the last
  500 ms; the INP interaction happens after idle.
- **REQ-TBT-003** THE SYSTEM SHALL store, aggregate, report (Markdown, HTML, CSV) and show TBT in the dashboard like the
  other metrics.
- **REQ-TBT-004** Result files measured before this feature SHALL stay valid; their TBT is null.

## Non-functional requirements

- **NFR-TBT-001** No new dependencies (Lighthouse is not added).
