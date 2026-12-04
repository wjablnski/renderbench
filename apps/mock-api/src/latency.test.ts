import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, test } from "vitest";
import { createServer } from "./server.ts";

const server = createServer();
let base = "";
beforeAll(async () => {
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => {
	server.close();
});

const setLatency = (body: string) =>
	fetch(`${base}/__control`, { method: "PUT", body });
const currentLatency = async () =>
	((await (await fetch(`${base}/__control`)).json()) as { latencyMs: number })
		.latencyMs;

async function timed(path: string): Promise<number> {
	const start = performance.now();
	await (await fetch(base + path)).arrayBuffer();
	return performance.now() - start;
}

async function medianOf(path: string, runs = 9): Promise<number> {
	const times: number[] = [];
	for (let i = 0; i < runs; i++) times.push(await timed(path));
	times.sort((a, b) => a - b);
	return times[Math.floor(runs / 2)] as number;
}

test("starts at 0 ms and reports the setting", async () => {
	expect(await currentLatency()).toBe(0);
	const res = await setLatency('{"latencyMs":250}');
	expect(res.status).toBe(200);
	expect(await res.json()).toEqual({ latencyMs: 250 });
	expect(await currentLatency()).toBe(250);
});

test.each([
	"not json",
	"{}",
	'{"latencyMs":-1}',
	'{"latencyMs":10001}',
	'{"latencyMs":1.5}',
	'{"latencyMs":"100"}',
	"null",
])("rejects %s and keeps the previous setting", async (body) => {
	await setLatency('{"latencyMs":7}');
	const res = await setLatency(body);
	expect(res.status).toBe(400);
	expect(await res.json()).toHaveProperty("error");
	expect(await currentLatency()).toBe(7);
});

test("control requests are never delayed", async () => {
	await setLatency('{"latencyMs":2000}');
	expect(await medianOf("/__control", 3)).toBeLessThan(100);
});

// Windows timers tick at ~15.6 ms, so ±5 ms cannot hold there. Measurements run in Linux containers,
// where this holds (~1 ms); CI runs it on Linux.
test.skipIf(process.platform === "win32")(
	"data requests are delayed by the configured latency within ±5 ms",
	async () => {
		await setLatency('{"latencyMs":0}');
		const baseline = await medianOf("/products/1");
		for (const latency of [100, 300]) {
			await setLatency(`{"latencyMs":${latency}}`);
			const added = (await medianOf("/products/1")) - baseline;
			expect(Math.abs(added - latency)).toBeLessThanOrEqual(5);
		}
	},
	15_000,
);
