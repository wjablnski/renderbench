import { expect, test } from "vitest";
import { readManifest } from "./client-modules.ts";

// Shape of a Next.js 16 (Turbopack) page_client-reference-manifest.js, shortened.
const SAMPLE = `(() => {
const e = (id) => ({ id, name: "*", chunks: [], async: false });
const m = {"moduleLoading":{"prefix":""},"clientModules":{
"[project]/node_modules/.pnpm/next@16.5.0/node_modules/next/dist/esm/client/components/layout-router.js":e(1),
"[project]/packages/shop-ui/src/CartControls.tsx":e(2),
"[project]/apps/test-shop/app/error.tsx":e(3)},"entryJSFiles":{}};
globalThis.__RSC_MANIFEST = globalThis.__RSC_MANIFEST || {};
globalThis.__RSC_MANIFEST["/ssr/products/[id]/page"] = m;
})();`;

test("maps client module ids to paths", () => {
	expect(readManifest(SAMPLE)).toEqual({
		"1": "[project]/node_modules/.pnpm/next@16.5.0/node_modules/next/dist/esm/client/components/layout-router.js",
		"2": "[project]/packages/shop-ui/src/CartControls.tsx",
		"3": "[project]/apps/test-shop/app/error.tsx",
	});
});

test("rejects a file that is not a manifest", () => {
	expect(() => readManifest("const x = 1;")).toThrow(
		"not a client reference manifest",
	);
});
