import type { UrlResult } from "@renderbench/core";
import { describe, expect, test } from "vitest";
import { parseUrlArgs, summaryLines } from "./urls.ts";

describe("parseUrlArgs (REQ-URL-001, -004)", () => {
	test("defaults", () => {
		expect(parseUrlArgs(["https://example.com/"])).toEqual({
			ok: true,
			config: {
				name: "urls",
				urls: ["https://example.com/"],
				networkProfiles: ["none"],
				cpuSlowdowns: [1],
				cacheModes: ["cold"],
				repetitions: 5,
				warmupRounds: 1,
			},
		});
	});
	test("repeated flags become dimensions", () => {
		const parsed = parseUrlArgs([
			"https://a.test/",
			"https://b.test/",
			"--network",
			"fast-4g",
			"--network",
			"slow-3g",
			"--cpu",
			"4",
			"--cache",
			"warm",
			"--repetitions",
			"10",
			"--warmup",
			"0",
			"--seed",
			"42",
			"--name",
			"mine",
		]);
		expect(parsed).toMatchObject({
			ok: true,
			config: {
				name: "mine",
				networkProfiles: ["fast-4g", "slow-3g"],
				cpuSlowdowns: [4],
				cacheModes: ["warm"],
				repetitions: 10,
				warmupRounds: 0,
				seed: 42,
			},
		});
	});
	test.each([
		[[]],
		[["file:///etc/passwd"]],
		[["https://a.test/", "--network", "5g"]],
		[["https://a.test/", "--cpu", "fast"]],
		[["https://a.test/", "--repetitions", "1.5"]],
		[["https://a.test/", "--unknown"]],
		[["https://a.test/", "--name", "Bad Name"]],
	])("rejects %j", (args) => {
		const parsed = parseUrlArgs(args);
		expect(parsed.ok).toBe(false);
	});
});

test("summaryLines: median and IQR per condition, failures counted", () => {
	const condition = {
		url: "https://a.test/",
		networkProfile: "none",
		cpuSlowdown: 1,
		cacheMode: "cold",
	} as const;
	const base = {
		round: 1,
		position: 0,
		startedAt: "2026-12-11T10:00:00.000Z",
		durationMs: 1,
		condition,
	};
	const measurements = [100, 200, 300].map((lcp, index) => ({
		...base,
		index,
		metrics: { lcp, fcp: 50, ttfb: 10, cls: 0, inp: null, tbt: null },
	}));
	const lines = summaryLines({
		config: {
			urls: ["https://a.test/"],
			networkProfiles: ["none"],
			cpuSlowdowns: [1],
			cacheModes: ["cold"],
		},
		measurements: [...measurements, { ...base, index: 3, error: "timeout" }],
	} as unknown as UrlResult);
	expect(lines).toEqual([
		"https://a.test/  none, cpu 1×, cold",
		"  n = 3, failed 1; LCP 200 ms (IQR 100 ms); FCP 50 ms (IQR 0 ms); TTFB 10 ms (IQR 0 ms); CLS 0.000 (IQR 0.000); TBT —",
	]);
});
