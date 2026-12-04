# 002 — Test shop and mock API: design

Implements [requirements.md](requirements.md). Next.js behaviour below was checked against the documentation bundled with
`next@16.5.0` (`node_modules/next/dist/docs/`) on 2026-12-04.

## Packages

```
apps/mock-api/          @renderbench/mock-api   Node http server, seeded data, latency control
apps/test-shop/         @renderbench/test-shop  Next.js build A: /csr /ssr /ssg /isr /rsc-streaming, /cart   (port 3000)
apps/test-shop-ppr/     @renderbench/test-shop-ppr Next.js build B: /ppr, /cart (cacheComponents)        (port 3001)
packages/shop-ui/       @renderbench/shop-ui    shared presentational components, CSS Modules, API client,
                                                cart store, product images
packages/core/          + API contract types (CatalogProduct, ProductListPage, Offer)
```

mock-api runs on port 4000. New dependencies: `next@16.5.0`, `react@19.3.1`, `react-dom@19.3.1` (apps, shop-ui),
`@types/react`/`@types/react-dom` (type-only), `sharp` (devDependency of shop-ui, used only by the one-off image
generator — ADR-004). No runtime dependency in mock-api (NFR-API-002).

## Mock API

**Data** (REQ-API-005): `src/data.ts` builds 100 products at start-up with a seeded PRNG (mulberry32, seed `42`) from
fixed word lists: `name` (adjective + noun), `description` (3 sentences), `image` (`/products/<id>.webp`),
`priceCents` (500–50 000), `stock` (0–50). Prices are integer cents (no float rounding).

**Endpoints** (REQ-API-001…-010):

| Request                  | Response `200`                                                         |
| ------------------------ | ---------------------------------------------------------------------- |
| `GET /products?page=<n>` | `{ page, pageCount, total, products: CatalogProduct[] }` — 24 per page |
| `GET /products/<id>`     | `CatalogProduct` = `{ id, name, description, image }`                  |
| `GET /offers?ids=<id,…>` | `{ offers: Offer[] }`, `Offer` = `{ productId, priceCents, stock }`    |
| `GET /offers?page=<n>`   | offers of the products on list page `n`                                |
| `PUT /__control`         | body `{ latencyMs }`, integer 0–10 000 → `{ latencyMs }`               |
| `GET /__control`         | `{ latencyMs }`                                                        |

Unknown id / page out of range → `404`; malformed query or body → `400 { error }` (REQ-API-004, -006). Data responses
carry `Access-Control-Allow-Origin: *` (REQ-API-010). Latency is a variable of each server instance; data handlers
`await setTimeout(latencyMs)` (`node:timers/promises`) before writing the response (no timer at all for 0 ms); `/__control` is never delayed
(REQ-API-008). Initial latency is 0 (REQ-API-009).

**Files:** `src/server.ts` exports `createServer()` (no listening, for tests and the build wrapper); `src/main.ts` listens
on `PORT` (default 4000); `src/with-mock-api.ts` is the build wrapper (ADR-005). All run directly with Node 26 type
stripping — no build step (001 ADR-003).

## Shared UI (`packages/shop-ui`)

- **Presentational components** (server/client-agnostic, no `"use client"`): `ShopLayout` (header, nav, `CartCounter`
  slot), `ProductGrid`, `ProductCard` (image, name, `price` slot), `ProductDetails` (image, name, description, `offer`
  slot, `AddToCartButton` slot), `Pagination`, `OfferView` (price + stock), `LoadingState` (grid / details / offer
  skeletons with the same box sizes as the loaded content, to avoid layout shift), `ErrorState`.
- **Client components** (`"use client"`): `CartCounter`, `AddToCartButton`, `CartView`, plus the CSR views
  `CsrListView` / `CsrProductView` (ADR-006).
- **Slots, not variants:** the price/offer area is a `ReactNode` prop. Each strategy decides what fills it — a value,
  a `<Suspense>` around an async component, or a client-fetched value. The surrounding markup is the same everywhere
  (REQ-SHOP-003).
- **API client** `api.ts`: `getProductPage(n, init)`, `getProduct(id, init)`, `getOffers(query, init)`; the `init`
  argument carries the strategy's caching options. Base URL: `MOCK_API_URL` on the server, `NEXT_PUBLIC_MOCK_API_URL`
  in the browser, both defaulting to `http://localhost:4000` (REQ-SHOP-011). Non-2xx or network errors throw
  `Error("Mock API request failed: <url> (<status>)")` (REQ-SHOP-012).
- **Cart** `cart.ts`: pure functions (`addItem`, `total`) plus a `localStorage` store read with
  `useSyncExternalStore` (server snapshot = empty cart). Items store an id/name/price snapshot taken at add time, so
  `/cart` needs no API call (REQ-SHOP-006, -007).
- **Styling:** CSS Modules and a system font stack (NFR-SHOP-004). Money formatted as `$` + `(cents / 100).toFixed(2)`,
  which gives identical output on server and client (no `Intl` locale differences, no hydration mismatch).

## Strategy mechanisms (REQ-SHOP-002)

Both pages start the catalog and offer requests **in parallel** (`Promise.all` or two un-awaited promises), so every
strategy waits one latency, not two (ADR-002).

| Strategy         | Route segment config                                                        | Catalog                                           | Offers                                      |
| ---------------- | --------------------------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------- |
| `/csr`           | `dynamic = "force-static"`, `generateStaticParams`                          | browser `fetch` in `useEffect`                    | browser `fetch` in `useEffect`              |
| `/ssr`           | `dynamic = "force-dynamic"`                                                 | `cache: "no-store"`, awaited                      | `cache: "no-store"`, awaited                |
| `/ssg`           | `dynamic = "force-static"`, `generateStaticParams`, `dynamicParams = false` | `cache: "force-cache"`                            | `cache: "force-cache"`                      |
| `/isr`           | `revalidate = 60`, `generateStaticParams`, `dynamicParams = false`          | `next: { revalidate: 60 }`                        | `next: { revalidate: 60 }`                  |
| `/rsc-streaming` | `dynamic = "force-dynamic"`                                                 | `no-store`, async component in `<Suspense>`       | `no-store`, async component in `<Suspense>` |
| `/ppr` (build B) | `generateStaticParams` (segment config unavailable)                         | `"use cache"` + `cacheLife("max")` → static shell | uncached `fetch` in `<Suspense>` → streamed |

Notes:

- CSR pages are server-prerendered **shells** (layout, headings, loading state); all product data comes from the browser.
- ISR fetches use `next.revalidate` rather than `force-cache`, so a background regeneration really calls the mock API
  and pays its latency (that is what ISR costs).
- RSC streaming and PPR share the same Suspense tree; they differ only in whether the catalog is cached into the shell.
- `generateStaticParams` returns pages 2–5 and ids 1–100 (REQ-SHOP-004); page 1 is the prefix route itself.

**Routes** (per strategy `<s>`): `app/<s>/page.tsx` (list page 1), `app/<s>/page/[n]/page.tsx`,
`app/<s>/products/[id]/page.tsx` — thin files that only pick the mechanism above and render shared components.
Plus `app/layout.tsx`, `app/cart/page.tsx`, `app/error.tsx` and a root `app/page.tsx` linking to the strategies.

**Images:** list page — the first row of 4 cards uses `loading="eager"`, the rest lazy; product page — the main image
uses `preload` (the LCP candidate). Same in every strategy.

## Build and run (REQ-SHOP-013)

- `pnpm build` (Turborepo) builds both shops. Each shop's `build` script is
  `node ../../packages/shop-ui/scripts/copy-images.ts && node ../mock-api/src/with-mock-api.ts next build`.
- `with-mock-api.ts` starts the mock API in-process on a free port, runs the given command with `MOCK_API_URL` pointing
  at it, stops the server and exits with the command's exit code (ADR-005). This makes builds self-contained, so CI
  builds and prerenders all pages without extra services.
- `pnpm start` runs `turbo run start` (persistent, uncached): mock API on 4000, `next start -p 3000` and `-p 3001`.
- `turbo.json`: `build` gains `outputs: [".next/**", "!.next/cache/**"]` and `dependsOn: ["^build", "transit"]`, so a
  change in mock-api data or shop-ui invalidates the cached shop builds; new task `start` (`persistent`, `cache: false`).
- Next.js app and shop-ui `tsconfig.json` files (always consumed by a bundler; `next/*` has no `exports` map for `nodenext`) override `module: "esnext"`, `moduleResolution: "bundler"`, `jsx`, and the Next
  plugin, as Next.js requires; `strict` is inherited. App `typecheck` = `next typegen && tsc --noEmit`.
- `next.config.ts`: `transpilePackages: ["@renderbench/shop-ui"]`, `images: { unoptimized: true }`; build B adds
  `cacheComponents: true, partialPrefetching: true`. Nothing else differs between the two configs.

## Decisions (ADRs)

### ADR-001 — Two Next.js apps sharing one UI package

- **Context:** with `cacheComponents` on, Next 16 removes `dynamic`, `revalidate` and `fetchCache` segment config
  (docs: route-segment-config, "Version History"), which SSG/ISR/SSR rely on. Phase 0 chose two builds (REQ-SHOP-010).
- **Options:** (a) one app built twice with `pageExtensions` tricks to hide routes — obscure, easy to break;
  (b) two apps sharing `@renderbench/shop-ui` — explicit.
- **Decision:** (b). Both apps contain only route files, a layout and `next.config.ts`; all UI, styles, API client and
  cart live in shop-ui.
- **Consequences:** two ports (3000, 3001); the runner (003) maps strategy → base URL. Measurement impact: the PPR app is
  a separate Node process with identical resources in Docker; documented as a threat to validity in the thesis.

### ADR-002 — Two data resources fetched in parallel

- **Context:** the list page needs offers for its 24 products. With `GET /offers?ids=` only, the ids are known only after
  the catalog response — a waterfall (two latencies) in every request-time strategy.
- **Decision:** add `GET /offers?page=<n>`; both pages issue catalog and offer requests in parallel.
- **Consequences:** every request-time strategy waits exactly one latency; differences come from rendering, not from an
  artificial waterfall.

### ADR-003 — Latency set through a control endpoint

- Decided in Phase 2: query parameters in page URLs force dynamic rendering and would break SSG/ISR. The runner calls
  `PUT /__control` before each measurement block; the shops are unaware of latency.

### ADR-004 — Pre-generated images, served unoptimised

- **Decision:** 100 WebP images, 400×400, generated once by `packages/shop-ui/scripts/generate-images.ts` (sharp,
  seeded noise + gradient so the files weigh like photos, ~20–30 KB) and **committed** to
  `packages/shop-ui/assets/products/`. Each shop's build copies them into its `public/products/` (git-ignored).
  `next/image` runs with `unoptimized: true`.
- **Why:** committed bytes are the strongest guarantee of NFR-SHOP-001 (no dependence on the libvips build). The image
  optimiser is not under study; switching it off removes server-side CPU work and an on-disk optimiser cache whose
  cold/warm state would otherwise vary between measurements. It is identical for all strategies either way.
- **Consequences:** images are served at one size (no `srcset`). Files under `public/` get `Cache-Control: max-age=0`,
  so in warm-cache mode the browser revalidates them (`304`) — the same for every strategy.

### ADR-005 — Self-contained builds with an in-process mock API

- **Decision:** `with-mock-api.ts` wraps `next build` (random port → `MOCK_API_URL`).
- **Why:** SSG/ISR/PPR must fetch data at build time; this keeps `pnpm build` a single command locally and in CI,
  and avoids port clashes when Turborepo builds both shops in parallel.
- **Consequence:** `NEXT_PUBLIC_MOCK_API_URL` is inlined at build time (Next.js behaviour), so the browser-side URL is
  fixed per build: `http://localhost:4000` by default, set to the Docker service URL in 003.

### ADR-006 — CSR views live in shop-ui

- CSR needs client components that fetch and render; putting `CsrListView`/`CsrProductView` in shop-ui (next to the
  presentational components they reuse) keeps the CSR route files as thin as the others.

## Decisions that can influence measurements (NFR-SHOP-005)

| Topic            | Decision                                                                                                                                                                                                    |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Request caching  | per-request strategies use `no-store` (NFR-SHOP-002); ISR uses `revalidate: 60`; PPR catalog `use cache`                                                                                                    |
| ISR regeneration | during long series some requests trigger background regeneration; this is real ISR behaviour                                                                                                                |
| Build separation | PPR served by a second Next.js process (ADR-001)                                                                                                                                                            |
| Images           | committed, identical, unoptimised, eager first row / preloaded product image (ADR-004)                                                                                                                      |
| Fonts            | system font stack — no web font downloads                                                                                                                                                                   |
| Layout shift     | skeletons match loaded sizes; cart counter has a fixed width before hydration                                                                                                                               |
| Data             | fixed seed, parallel requests, one latency per page (ADR-002)                                                                                                                                               |
| Host timers      | Windows timers tick at ~15.6 ms (measured: `sleep(100)` → 101–125 ms); in Linux containers the added latency is within ~1 ms. Never measure on the Windows host directly; the ±5 ms test runs on Linux (CI) |

## Testing

- **mock-api (integration, Vitest):** server on port 0; every endpoint and error code; `/__control` validation; CORS
  header; latency accuracy ±5 ms at 0/100/300 ms (NFR-API-001); determinism — two server instances return
  byte-identical bodies, and a SHA-256 of the full dataset is pinned so accidental data changes fail the test.
- **shop-ui (unit, Vitest):** cart functions (add, increment, total), API client error message.
- **shops:** CI builds both (prerendering all pages proves REQ-SHOP-004 and build-time error handling paths compile).
  Task verification uses the Next build output (route type symbols) and `curl` timings. A cross-strategy
  "identical visible content" check needs a browser and is added to the Playwright tests in 003.

## Spec changes (approved 2026-12-04, applied to requirements.md)

- **REQ-API-003:** "WHEN it receives `GET /offers?ids=<id,…>` **or `GET /offers?page=<n>`** THE SYSTEM SHALL return the
  offer data (price, stock) for each requested product **or for the products on list page `n`**." (ADR-002)
- **REQ-API-009:** "THE SYSTEM SHALL start with a latency of 0 ms." — drop "unless a start-up setting overrides it";
  the runner always sets latency through `/__control`, so a start-up override would be unused code.

## Risks

| Risk                                                          | Mitigation                                                                            |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| CSS Modules from a workspace package under Turbopack          | first task builds a minimal page through shop-ui before the rest                      |
| `next typegen` / Next build typecheck with TypeScript 7       | verified in the first shop task; fallback per 001 ADR-001                             |
| pnpm 12 blocks install scripts (sharp, Next's optional sharp) | allow-list only what the build needs, recorded in `pnpm-workspace.yaml`               |
| Node type stripping of workspace packages (001 ADR-003)       | not exercised yet: mock-api imports only types from core (erased); stays open for 003 |
