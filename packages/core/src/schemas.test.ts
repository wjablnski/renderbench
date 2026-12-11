import { describe, expect, test } from "vitest";
import {
	type ExperimentConfig,
	ExperimentConfigSchema,
	type ExperimentResult,
	ExperimentResultSchema,
	MeasurementSchema,
} from "./schemas.ts";

const config: ExperimentConfig = {
	name: "thesis",
	strategies: ["csr", "ssr", "ssg", "isr", "rsc-streaming", "ppr"],
	pages: ["list", "product"],
	networkProfiles: ["none", "fast-4g", "slow-3g"],
	cpuSlowdowns: [1, 4],
	latenciesMs: [0, 100, 300, 1000],
	cacheModes: ["cold", "warm"],
	repetitions: 30,
	warmupRounds: 3,
};

describe("ExperimentConfigSchema", () => {
	test("accepts a valid config, with and without a seed", () => {
		expect(ExperimentConfigSchema.parse(config)).toEqual(config);
		expect(ExperimentConfigSchema.parse({ ...config, seed: 42 }).seed).toBe(42);
	});

	test.each<[string, Record<string, unknown>]>([
		["name", { name: "Bad Name!" }],
		["name", { name: "" }],
		["strategies", { strategies: [] }],
		["strategies", { strategies: ["spa"] }],
		["strategies", { strategies: ["csr", "csr"] }],
		["pages", { pages: ["home"] }],
		["networkProfiles", { networkProfiles: ["5g"] }],
		["cpuSlowdowns", { cpuSlowdowns: [0.5] }],
		["latenciesMs", { latenciesMs: [10_001] }],
		["latenciesMs", { latenciesMs: [1.5] }],
		["cacheModes", { cacheModes: ["hot"] }],
		["repetitions", { repetitions: 0 }],
		["warmupRounds", { warmupRounds: -1 }],
		["seed", { seed: 2 ** 32 }],
		["", { extra: true }],
	])("rejects an invalid %s", (path, override) => {
		const result = ExperimentConfigSchema.safeParse({ ...config, ...override });
		expect(result.success).toBe(false);
		expect(result.error?.issues[0]?.path[0] ?? "").toBe(path);
	});

	test("reports every problem, not just the first", () => {
		const result = ExperimentConfigSchema.safeParse({
			...config,
			repetitions: 0,
			pages: [],
		});
		expect(result.error?.issues.map((issue) => issue.path[0])).toEqual([
			"pages",
			"repetitions",
		]);
	});
});

describe("ExperimentResultSchema", () => {
	const combination = {
		strategy: "ssr",
		page: "product",
		networkProfile: "none",
		cpuSlowdown: 1,
		latencyMs: 0,
		cacheMode: "cold",
	} as const;
	const result: ExperimentResult = {
		schemaVersion: 1,
		config,
		seed: 42,
		startedAt: "2026-12-04T10:00:00.000Z",
		finishedAt: "2026-12-04T11:00:00.000Z",
		interruptions: [{ resumedAt: "2026-12-04T10:30:00.000Z" }],
		environment: {
			commit: "a".repeat(40),
			dirty: false,
			docker: { version: "29.10.1", cpus: 12, memoryBytes: 1, kernel: "6.6" },
			containers: {
				runner: { image: "sha256:abc", cpuset: "7-10", memoryBytes: 4 },
			},
			host: { cpuModel: "x", logicalCores: 12, memoryBytes: 1, os: "linux" },
			versions: {
				node: "26.14.0",
				next: "16.5.0",
				react: "19.3.1",
				playwright: "1.65.2",
				chromium: "150.0",
				webVitals: "6.2.3",
			},
			cpuCalibrationMs: 12.5,
		},
		measurements: [
			{
				index: 0,
				round: 0,
				position: 0,
				startedAt: "2026-12-04T10:00:01.000Z",
				durationMs: 1200,
				combination,
				metrics: { lcp: 300, cls: 0, fcp: 250, ttfb: 20, inp: null, tbt: 0 },
			},
			{
				index: 1,
				round: 0,
				position: 1,
				startedAt: "2026-12-04T10:00:03.000Z",
				durationMs: 60000,
				combination,
				error: "Timeout 60000ms exceeded",
			},
		],
	};

	test("round-trips through JSON", () => {
		const parsed = ExperimentResultSchema.parse(
			JSON.parse(JSON.stringify(result)),
		);
		expect(parsed).toEqual(result);
	});

	test("rejects a measurement with neither metrics nor an error", () => {
		const { metrics: _, ...bare } = result.measurements[0] as {
			metrics: unknown;
		};
		expect(
			ExperimentResultSchema.safeParse({ ...result, measurements: [bare] })
				.success,
		).toBe(false);
	});
});

test("TBT is optional in files measured before feature 009 and parses as null", () => {
	const parsed = MeasurementSchema.parse({
		index: 0,
		round: 0,
		position: 0,
		startedAt: "2026-12-04T10:00:01.000Z",
		durationMs: 1,
		combination: {
			strategy: "ssr",
			page: "list",
			networkProfile: "none",
			cpuSlowdown: 1,
			latencyMs: 0,
			cacheMode: "cold",
		},
		metrics: { lcp: 1, cls: 0, fcp: 1, ttfb: 1, inp: null },
	});
	expect("metrics" in parsed && parsed.metrics.tbt).toBe(null);
});
