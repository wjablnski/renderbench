# 005 — Build analysis: design

Implements [requirements.md](requirements.md).

## Flow of `pnpm bench build-stats`

1. Launcher (`bench.ts`): build images, start the servers (as for experiments).
2. For each shop service, `docker compose exec` runs `packages/cli/src/build-stats/client-modules.ts` against the
   service's own `.next` directory and prints a map `{ module id: module path }`. Next.js writes a
   `page_client-reference-manifest.js` per route; it is executable JavaScript assigning `globalThis.__RSC_MANIFEST`, so it
   is evaluated in a `node:vm` sandbox and `clientModules[path].id` is read.
3. The launcher passes host environment and client modules to `docker compose run runner build-stats` (environment
   variables `RB_ENVIRONMENT`, `RB_CLIENT_MODULES`).
4. Runner: for every strategy × page, a fresh context loads the page (same content-ready wait as measurements, no
   throttling) and sums Resource Timing entries of JavaScript files (`initiatorType === "script"` or a `.js` path):
   count, `encodedBodySize` (transferred, `next start` compresses) and `decodedBodySize`. It also reads the RSC payload
   the page received (`self.__next_f`) and collects its client references (`<row>:I[id, chunks, export]`).
   4a. Each reference is mapped to its module path with the map from step 2.
5. Result validated with `BuildStatsSchema`, written with `wx`, summary table printed.

Route keys: `/<strategy>/page` (list) and `/<strategy>/products/[id]/page` (product) in the matching app.

## Implementation decisions

| #   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | JS size is measured in the browser, not by summing chunk files: it is what a visitor really downloads (lazy chunks loaded before content-ready included, prefetches of other routes' RSC payloads excluded because they are not JS).                                                                                                                                                                                                                                                                     |
| D2  | Client components come from the page's RSC payload, not from the manifest: Turbopack writes the same app-wide manifest for every route (verified: 13 identical modules on all routes), so it cannot tell strategies apart. The payload lists exactly the client components the server render references (CSR product page: `CsrProductView`; SSR product page: `AddToCartButton` and Next's `Image`). Components nested inside another client component are not listed — they are part of that boundary. |
| D3  | A module is a "project" module when its path does not contain `node_modules`; framework modules (Next.js router internals) are counted separately.                                                                                                                                                                                                                                                                                                                                                       |
| D4  | Payload is read from the HTML document (a second request in the same context), because Next.js empties `self.__next_f` after hydration.                                                                                                                                                                                                                                                                                                                                                                  |
| D5  | First result (2026-12-11): every strategy in `test-shop` downloads the same 8 JS files (145.0 KiB transferred, 478.8 KiB decoded); `test-shop-ppr` 7 files (143.7 KiB). Turbopack puts all of `shop-ui`'s client code into chunks shared by the whole app, so JS size does not differ by strategy here; client components do (CSR renders `CsrListView`/`CsrProductView`, server strategies `AddToCartButton`).                                                                                          |
