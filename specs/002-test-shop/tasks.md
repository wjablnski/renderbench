# 002 — Test shop and mock API: tasks

Implements [design.md](design.md) on `feat/002-test-shop`. Every task ends with `pnpm lint`, `pnpm typecheck`,
`pnpm test` and `pnpm build` clean. The tracer bullet (mock API → shared UI → one SSR page built and served) is complete
after T3; the riskiest unknowns (CSS Modules from a workspace package, TS 7 with Next.js) are retired there.

## T1 — API contract types and mock API data endpoints

- [x] **Requirements:** REQ-API-001, -002, -003, -004, -005, -010, NFR-API-002
- **Depends on:** —
- **Work:** `CatalogProduct`, `ProductListPage`, `Offer` types in `packages/core`; `apps/mock-api` package with
  `src/data.ts` (seeded generation) and `src/server.ts` (`createServer()`, routing, `404`/`400`, CORS).
- **Done when:** integration tests cover every endpoint and error code, CORS, and determinism (two instances
  byte-identical; pinned SHA-256 of the dataset).
- **Verify:** `pnpm --filter @renderbench/mock-api test`

## T2 — Latency control, entry point and build wrapper

- [x] **Requirements:** REQ-API-006, -007, -008, -009, NFR-API-001
- **Depends on:** T1
- **Work:** `/__control` (`GET`, `PUT` with validation), delay on data endpoints only; `src/main.ts` (`PORT`, default
  4000); `src/with-mock-api.ts`; `start` script and Turborepo `start` task.
- **Done when:** tests cover control validation, "control is never delayed", and latency within ±5 ms at 0/100/300 ms.
- **Verify:**
  - `pnpm --filter @renderbench/mock-api test`
  - `node apps/mock-api/src/with-mock-api.ts node -e "fetch(process.env.MOCK_API_URL+'/products/1').then(r=>process.exit(r.ok?0:1))"` exits 0

## T3 — Tracer bullet: shop-ui skeleton and the SSR product page

- [x] **Requirements:** REQ-SHOP-001 (partial), -002 (SSR), -011, -012, -013, NFR-SHOP-002, -004
- **Depends on:** T2
- **Work:** `packages/shop-ui` with `ShopLayout`, `ProductDetails`, `OfferView`, `ErrorState`, a CSS Module and
  `api.ts` (+ unit test for the error message); `apps/test-shop` with `next.config.ts`, tsconfig, `app/layout.tsx`,
  `app/error.tsx`, `app/ssr/products/[id]/page.tsx`; build via `with-mock-api.ts`; `typecheck` via `next typegen`;
  Turborepo `build` outputs and `transit` dependency; pnpm build-script allow-list if needed.
- **Done when:** `pnpm build` prerenders nothing yet but compiles; with `pnpm start` running, the SSR product page shows
  the product name and price; with the mock API stopped, the page shows the error state.
- **Verify:**
  - `pnpm build`, then `pnpm start`
  - `curl -s localhost:3000/ssr/products/1 | grep -c "<h1"` ≥ 1
  - stop mock API → page renders `ErrorState`

## T4 — Product images

- [x] **Requirements:** REQ-SHOP-009, NFR-SHOP-001
- **Depends on:** T3
- **Work:** `scripts/generate-images.ts` (sharp devDependency), 100 committed WebP files in `assets/products/`,
  `scripts/copy-images.ts` wired into the shop build; `next/image` with `unoptimized: true`; product image uses `preload`.
- **Done when:** generator is deterministic and the image appears on the SSR product page.
- **Verify:**
  - running the generator twice leaves `git status` clean
  - `curl -sI localhost:3000/products/1.webp` returns `200` and `image/webp`

## T5 — List page and SSR list routes

- [x] **Requirements:** REQ-SHOP-001, -002 (SSR), -008
- **Depends on:** T4
- **Work:** `ProductGrid`, `ProductCard` (price slot, eager first row), `Pagination`; `app/ssr/page.tsx`,
  `app/ssr/page/[n]/page.tsx`; catalog and offers requested in parallel.
- **Done when:** `/ssr` and `/ssr/page/2…5` render 24 products each (the last page 4), links stay under `/ssr`.
- **Verify:**
  - `curl -s localhost:3000/ssr/page/2` contains 24 product links under `/ssr/products/`
  - with `PUT /__control {"latencyMs":300}`, `curl -w "%{time_starttransfer}"` on `/ssr` is ≈ 0.3 s (one latency, not two)

## T6 — SSG and ISR routes

- [x] **Requirements:** REQ-SHOP-002 (SSG, ISR), -004, -005
- **Depends on:** T5
- **Work:** `app/ssg/**` and `app/isr/**` (3 route files each) per the strategy table.
- **Done when:** build output marks all `/ssg` and `/isr` pages as prerendered (5 list + 100 product pages each).
- **Verify:**
  - `pnpm build` output lists `/ssg/...` and `/isr/...` as SSG with the expected path counts and `/isr` with revalidate 60s
  - with latency 1000 ms, `curl -w "%{time_starttransfer}"` on `/ssg/products/1` stays well under 1 s

## T7 — RSC streaming routes and loading states

- [x] **Requirements:** REQ-SHOP-002 (RSC streaming), -003
- **Depends on:** T5
- **Work:** `LoadingState` skeletons sized like the loaded content; async catalog/offer components in `<Suspense>`;
  `app/rsc-streaming/**`.
- **Done when:** the first bytes arrive before the latency elapses and the data arrives in the same response later.
- **Verify:** with latency 1000 ms, `curl -w "%{time_starttransfer} %{time_total}"` on `/rsc-streaming` shows TTFB well
  under 1 s and total ≥ 1 s

## T8 — CSR routes

- [x] **Requirements:** REQ-SHOP-002 (CSR), REQ-API-010
- **Depends on:** T7
- **Work:** `CsrListView`, `CsrProductView` (client fetch, same skeletons and error state); `app/csr/**` as static shells.
- **Done when:** CSR pages show data in a browser, and their HTML contains no product data.
- **Verify:**
  - `curl -s localhost:3000/csr/products/1` contains the skeleton and not the product name
  - in a browser the product appears; DevTools shows the request going to `localhost:4000`

## T9 — Cart

- [x] **Requirements:** REQ-SHOP-006, -007
- **Depends on:** T3
- **Work:** `cart.ts` (+ unit tests), `AddToCartButton`, `CartCounter` (fixed width), `CartView`, `app/cart/page.tsx`;
  wire the button into every product page.
- **Done when:** adding to cart updates the counter, survives reload, and `/cart` shows items and the total.
- **Verify:** `pnpm --filter @renderbench/shop-ui test`; manual browser check on `/ssr/products/1` and `/cart`

## T10 — PPR app

- [x] **Requirements:** REQ-SHOP-002 (PPR), -004, -010
- **Depends on:** T7, T9
- **Work:** `apps/test-shop-ppr` (`cacheComponents`, `partialPrefetching`), `app/ppr/**` with `"use cache"` catalog
  and Suspense offers, `/cart`, layout, error page; port 3001.
- **Done when:** build output marks `/ppr` routes as partial prerender, and the static shell contains catalog data.
- **Verify:**
  - `pnpm build` output shows the partial-prerender symbol for `/ppr` routes
  - with latency 1000 ms, `curl -s localhost:3001/ppr/products/1` returns the product name in the first chunk
    (TTFB well under 1 s) and the price later

## T11 — Whole-shop check

- [x] **Requirements:** REQ-SHOP-003, -008, -013, NFR-SHOP-003, NFR-SHOP-005
- **Depends on:** T6, T8, T10
- **Work:** root `app/page.tsx` linking all strategies; `pnpm start` brings up all three processes; README section on
  running the shop; a TTFB/total-time table for every strategy at 0 and 300 ms recorded in the PR description.
- **Done when:** every strategy's list and product page looks identical in a browser and behaves as the strategy table
  says; semantic HTML, alt text and labelled button checked.
- **Verify:** `pnpm start`; `curl` timing table; manual visual comparison of `/csr`, `/ssr`, `/ssg`, `/isr`,
  `/rsc-streaming`, `/ppr` for product 1 and list page 2.

## T12 — Close the feature

- [x] **Requirements:** constitution §5.5
- **Depends on:** T11
- **Work:** collect shortcut markers (`ponytail-debt`), fill "Known shortcuts", tick all boxes, mark the PR ready.
- **Done when:** CI is green and this file is complete.
- **Verify:** `gh pr checks` green.

## Known shortcuts

Collected with `ponytail-debt` on 2026-12-04:

- `packages/shop-ui/src/LoadingState.tsx:19` — the grid skeleton always has 24 placeholders, so the last list page
  (4 products) shifts layout when loaded. **Ceiling:** only page 5 is affected. **Upgrade:** size the skeleton from the
  page number if that page is ever measured.
- `packages/shop-ui/src/api.ts:20` — an unknown product id becomes an error page (500) in request-time strategies,
  while prerendered ones return 404. **Ceiling:** unknown ids are never measured. **Upgrade:** map API 404s to
  `notFound()` if they ever matter.
- `apps/test-shop-ppr/app/layout.tsx:5` — layout, error and cart pages are copies of `apps/test-shop`.
  **Ceiling:** three small files kept identical by hand. **Upgrade:** move them into shop-ui if they start to diverge.

Deferred to 003 (not code shortcuts):

- The cross-strategy "identical visible content" check (REQ-SHOP-003) was run manually through Chrome DevTools Protocol
  (all 6 strategies pixel-identical for list page 1, list page 2 and product 1); it becomes a Playwright test in 003.
- PPR's dynamic part showed ~40 ms more server time than RSC streaming at 0 ms latency on the Windows host; re-check in
  the Linux container before interpreting it.
