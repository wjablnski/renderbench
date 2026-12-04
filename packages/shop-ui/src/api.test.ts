import { afterEach, expect, test, vi } from "vitest";
import { getProduct } from "./api.ts";

afterEach(() => {
	vi.unstubAllGlobals();
	vi.unstubAllEnvs();
});

test("an error response names the URL and status", async () => {
	vi.stubEnv("MOCK_API_URL", "http://api.test");
	vi.stubGlobal("fetch", async () => new Response("{}", { status: 404 }));
	await expect(getProduct(7)).rejects.toThrow(
		"Mock API request failed: http://api.test/products/7 (404)",
	);
});

test("an unreachable API names the URL", async () => {
	vi.stubEnv("MOCK_API_URL", "http://api.test");
	vi.stubGlobal("fetch", async () => {
		throw new TypeError("fetch failed");
	});
	await expect(getProduct(7)).rejects.toThrow(
		"Mock API request failed: http://api.test/products/7 (unreachable)",
	);
});
