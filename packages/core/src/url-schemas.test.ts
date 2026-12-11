import { describe, expect, test } from "vitest";
import { UrlExperimentConfigSchema, UrlResultSchema } from "./schemas.ts";

const config = {
	name: "my-site",
	urls: ["https://example.com/", "http://localhost:3000/a"],
	networkProfiles: ["none", "slow-3g"],
	cpuSlowdowns: [1],
	cacheModes: ["cold"],
	repetitions: 3,
	warmupRounds: 1,
};

describe("UrlExperimentConfigSchema (REQ-URL-004)", () => {
	test("accepts http and https URLs", () => {
		expect(UrlExperimentConfigSchema.safeParse(config).success).toBe(true);
	});
	test.each([
		["file:///etc/passwd"],
		["javascript:alert(1)"],
		["ftp://example.com/"],
		["not a url"],
	])("rejects %s", (url) => {
		expect(
			UrlExperimentConfigSchema.safeParse({ ...config, urls: [url] }).success,
		).toBe(false);
	});
	test("rejects duplicate URLs", () => {
		const urls = ["https://example.com/", "https://example.com/"];
		expect(
			UrlExperimentConfigSchema.safeParse({ ...config, urls }).success,
		).toBe(false);
	});
});

describe("UrlResultSchema (REQ-URL-005)", () => {
	const condition = {
		url: "https://example.com/",
		networkProfile: "none",
		cpuSlowdown: 1,
		cacheMode: "cold",
	};
	const base = {
		index: 2,
		round: 1,
		position: 0,
		startedAt: "2026-12-11T10:00:00.000Z",
		durationMs: 900,
		condition,
	};
	const result = {
		schemaVersion: 1,
		kind: "urls",
		config,
		seed: 7,
		startedAt: "2026-12-11T10:00:00.000Z",
		finishedAt: "2026-12-11T10:01:00.000Z",
		environment: {
			host: { cpuModel: "cpu", logicalCores: 4, memoryBytes: 1, os: "Linux" },
			versions: {
				node: "26",
				playwright: "1.65.2",
				chromium: "159",
				webVitals: "6.2.3",
			},
			cpuCalibrationMs: 300,
		},
		measurements: [
			{ ...base, metrics: { lcp: 500, cls: 0, fcp: 400, ttfb: 50, inp: null } },
			{ ...base, index: 3, error: "timeout" },
		],
	};
	test("accepts measurements and failures", () => {
		expect(UrlResultSchema.safeParse(result).success).toBe(true);
	});
	test("is not an experiment result", () => {
		expect(
			UrlResultSchema.safeParse({ ...result, kind: undefined }).success,
		).toBe(false);
	});
});
