# 002 — Test shop and mock API: requirements

The system under test: a small Next.js shop that renders the same pages with six rendering strategies, fed by a mock API
whose response latency is controlled by the experimenter. This feature builds and runs both; measuring them is feature 003.

## Background: data model and strategies

Every measured page needs two kinds of data, so that strategies which split a page (streaming, PPR) have something to split:

- **Catalog data** — product name, description, image. Rarely changes; may be cached or prerendered.
- **Offer data** — price and stock. Treated as live: strategies that render per request fetch it on every request.

| Strategy      | Route prefix     | Catalog data fetched                         | Offer data fetched                           |
| ------------- | ---------------- | -------------------------------------------- | -------------------------------------------- |
| CSR           | `/csr`           | in the browser, after hydration              | in the browser, after hydration              |
| SSR           | `/ssr`           | on the server, every request, before sending | on the server, every request, before sending |
| SSG           | `/ssg`           | at build time                                | at build time                                |
| ISR           | `/isr`           | at build time, revalidated every 60 s        | at build time, revalidated every 60 s        |
| RSC streaming | `/rsc-streaming` | on the server, every request, streamed       | on the server, every request, streamed       |
| PPR           | `/ppr`           | at build time, part of the static shell      | on the server, every request, streamed       |

## User stories

- **US-1** As a researcher, I want the same shop rendered with six strategies, so that differences in measurements come only from the rendering strategy.
- **US-2** As a researcher, I want to set the mock API's response latency between measurement blocks without rebuilding or restarting anything, so that latency can be an experiment dimension.
- **US-3** As a researcher, I want the shop's data to be identical on every run, so that results are reproducible.
- **US-4** As the measurement runner (feature 003), I want a scripted "add to cart" interaction on the product page, so that INP can be measured.
- **US-5** As a visitor of the shop, I want to browse products, open a product and add it to a cart, so that the shop behaves like a real one.

## Functional requirements

### Mock API (`apps/mock-api`)

- **REQ-API-001** WHEN it receives `GET /products?page=<n>` THE SYSTEM SHALL return the catalog data of page `n` (24 products per page) together with the page number, page count and total product count.
- **REQ-API-002** WHEN it receives `GET /products/<id>` THE SYSTEM SHALL return the catalog data of that product.
- **REQ-API-003** WHEN it receives `GET /offers?ids=<id,…>` or `GET /offers?page=<n>` THE SYSTEM SHALL return the offer data (price, stock) for each requested product or for the products on list page `n`.
- **REQ-API-004** WHEN a request names an unknown product or a page out of range THE SYSTEM SHALL respond `404`; WHEN a query parameter is malformed THE SYSTEM SHALL respond `400` with an error message.
- **REQ-API-005** THE SYSTEM SHALL serve exactly 100 products generated from a fixed seed, so that every start produces byte-identical responses.
- **REQ-API-006** WHEN it receives `PUT /__control` with a JSON body `{ "latencyMs": <integer 0–10000> }` THE SYSTEM SHALL use that latency for all subsequent data requests and respond with the new setting; WHEN the body is invalid THE SYSTEM SHALL respond `400` and keep the previous setting.
- **REQ-API-007** WHEN it receives `GET /__control` THE SYSTEM SHALL return the current latency setting.
- **REQ-API-008** WHEN it receives a data request (REQ-API-001 to -003) THE SYSTEM SHALL delay the response by exactly the current latency, with no random variation. Control requests are not delayed.
- **REQ-API-009** THE SYSTEM SHALL start with a latency of 0 ms.
- **REQ-API-010** THE SYSTEM SHALL allow cross-origin `GET` requests to data endpoints, so that the CSR pages can call it from the browser.

### Test shop (`apps/test-shop`)

- **REQ-SHOP-001** THE SYSTEM SHALL serve, for each strategy prefix `<s>` in the table above: a product list at `<s>` (page 1) and `<s>/page/<n>` (pages 2–5), and a product page at `<s>/products/<id>`.
- **REQ-SHOP-002** THE SYSTEM SHALL fetch catalog and offer data in each strategy exactly as the strategy table specifies.
- **REQ-SHOP-003** THE SYSTEM SHALL render every strategy with the same presentational components; for the same data, the visible content of a fully loaded page SHALL be identical across strategies. Where a strategy shows a loading state (CSR, RSC streaming, PPR), all of them SHALL use the same loading component.
- **REQ-SHOP-004** WHEN SSG, ISR or PPR routes are built THE SYSTEM SHALL prerender all 5 list pages and all 100 product pages.
- **REQ-SHOP-005** WHEN the ISR revalidation period (60 s) has passed and a page is requested THE SYSTEM SHALL regenerate the page in the background according to standard Next.js ISR behaviour.
- **REQ-SHOP-006** WHEN the user activates "Add to cart" on a product page THE SYSTEM SHALL add the product to the cart, update the cart counter in the header, and persist the cart in the browser.
- **REQ-SHOP-007** THE SYSTEM SHALL provide a cart page at `/cart` listing cart items with quantities and the total price, rendered in the browser from the persisted cart. It is shared by all strategies and is not an experiment dimension.
- **REQ-SHOP-008** THE SYSTEM SHALL keep navigation within a strategy: links from a list page to product pages and between list pages stay under the same prefix.
- **REQ-SHOP-009** THE SYSTEM SHALL serve product images as static assets of the shop through `next/image` with the same configuration in every strategy, so that API latency does not affect image delivery.
- **REQ-SHOP-010** WHERE a strategy needs an app-wide Next.js setting that would change the behaviour of other strategies (PPR), THE SYSTEM SHALL produce a separate production build from the same source code; each build SHALL serve only the routes of its own strategies.
- **REQ-SHOP-011** THE SYSTEM SHALL read the mock API base URL from configuration, separately for server-side and browser-side requests.
- **REQ-SHOP-012** WHEN the mock API is unreachable or returns an error during a request THE SYSTEM SHALL show an error state instead of a broken page; WHEN it is unreachable during a build THE SYSTEM SHALL fail the build with a message naming the API URL.
- **REQ-SHOP-013** THE SYSTEM SHALL be measured only as a production build (`next build` + `next start`), with one command to build and one to start both builds.

## Non-functional requirements

- **NFR-API-001** The added delay SHALL be within ±5 ms of the configured latency, verified by a test.
- **NFR-API-002** The mock API SHALL use only the Node.js standard library, without a web framework (constitution §5).
- **NFR-SHOP-001** Product images SHALL be deterministic (same bytes on every build) and of identical dimensions.
- **NFR-SHOP-002** Every request between the shop and the mock API that the strategy table marks "every request" SHALL bypass all Next.js caches (Data Cache, fetch memoisation across requests).
- **NFR-SHOP-003** The shop SHALL use semantic HTML, alt text on images and labelled controls, so that it behaves like a well-built real shop (constitution §8).
- **NFR-SHOP-004** The shop SHALL add no runtime dependencies beyond Next.js and React; styling uses what Next.js supports out of the box.
- **NFR-SHOP-005** Every decision that can influence measurements (caching, image optimisation, build separation) SHALL be documented in `design.md` (constitution §2).

## Out of scope

- Measuring anything (runner, web-vitals, throttling) — feature 003.
- Docker and `docker-compose.yml` — feature 003. In this feature, apps run directly on the host.
- Measuring the cart page per strategy (decided in Phase 2: the cart is client-side state and identical in every strategy).
- Checkout, payments, user accounts, search, filtering, sorting.
- A real database or changing data over time; offer data is fixed, "live" only in how often it is fetched.
- Random latency (jitter) and per-endpoint latency.
- Edge runtime, i18n, dark mode.
- Build-output analysis (JS size, client components) — feature 005.
