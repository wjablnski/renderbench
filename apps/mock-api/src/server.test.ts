import { createHash } from "node:crypto";
import type { AddressInfo } from "node:net";
import type {
	CatalogProduct,
	OfferList,
	ProductListPage,
} from "@renderbench/core";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { catalog, offers } from "./data.ts";
import { createServer } from "./server.ts";

async function start() {
	const server = createServer();
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	const { port } = server.address() as AddressInfo;
	return { server, base: `http://127.0.0.1:${port}` };
}

let api: Awaited<ReturnType<typeof start>>;
beforeAll(async () => {
	api = await start();
});
afterAll(() => {
	api.server.close();
});

const get = (path: string) => fetch(api.base + path);
const json = async <T>(path: string): Promise<T> =>
	(await get(path)).json() as Promise<T>;

describe("GET /products?page=n", () => {
	test("returns 24 products per page and page metadata", async () => {
		const page = await json<ProductListPage>("/products?page=1");
		expect(page).toMatchObject({ page: 1, pageCount: 5, total: 100 });
		expect(page.products.map((p) => p.id)).toEqual(
			Array.from({ length: 24 }, (_, i) => i + 1),
		);
	});

	test("last page holds the remaining 4 products", async () => {
		const page = await json<ProductListPage>("/products?page=5");
		expect(page.products.map((p) => p.id)).toEqual([97, 98, 99, 100]);
	});

	test.each(["/products?page=6", "/products?page=999"])(
		"%s is 404",
		async (path) => {
			expect((await get(path)).status).toBe(404);
		},
	);

	test.each([
		"/products",
		"/products?page=0",
		"/products?page=abc",
		"/products?page=1.5",
	])("%s is 400 with an error message", async (path) => {
		const res = await get(path);
		expect(res.status).toBe(400);
		expect(await res.json()).toHaveProperty("error");
	});
});

describe("GET /products/:id", () => {
	test("returns catalog data", async () => {
		const product = await json<CatalogProduct>("/products/7");
		expect(product).toEqual(catalog[6]);
		expect(product.image).toBe("/products/7.webp");
	});

	test("unknown id is 404, malformed id is 400", async () => {
		expect((await get("/products/101")).status).toBe(404);
		expect((await get("/products/abc")).status).toBe(400);
	});
});

describe("GET /offers", () => {
	test("by ids", async () => {
		const { offers: result } = await json<OfferList>("/offers?ids=3,1");
		expect(result.map((o) => o.productId)).toEqual([3, 1]);
	});

	test("by list page", async () => {
		const { offers: result } = await json<OfferList>("/offers?page=5");
		expect(result.map((o) => o.productId)).toEqual([97, 98, 99, 100]);
	});

	test.each([
		["/offers", 400],
		["/offers?ids=1&page=1", 400],
		["/offers?ids=1,x", 400],
		["/offers?ids=1,101", 404],
		["/offers?page=6", 404],
	])("%s is %i", async (path, status) => {
		expect((await get(path)).status).toBe(status);
	});
});

test("unknown route is 404 and non-GET is 405", async () => {
	expect((await get("/nope")).status).toBe(404);
	expect(
		(await fetch(`${api.base}/products?page=1`, { method: "POST" })).status,
	).toBe(405);
});

test("data responses allow cross-origin reads", async () => {
	expect(
		(await get("/products/1")).headers.get("access-control-allow-origin"),
	).toBe("*");
});

describe("determinism", () => {
	test("two server instances return byte-identical responses", async () => {
		const other = await start();
		try {
			for (const path of [
				"/products?page=1",
				"/products?page=5",
				"/products/42",
				"/offers?page=3",
			]) {
				const [a, b] = await Promise.all([get(path), fetch(other.base + path)]);
				expect(await b.text()).toBe(await a.text());
			}
		} finally {
			other.server.close();
		}
	});

	test("dataset matches the pinned fingerprint", () => {
		// A change here means every past measurement used different data: update only on purpose.
		const hash = createHash("sha256")
			.update(JSON.stringify({ catalog, offers }))
			.digest("hex");
		expect(hash).toBe(
			"617dd44220ab45eec3bae5ed1a71f82c80f4f8ef30c89bf32c054ff4a8dc3e76",
		);
	});
});
