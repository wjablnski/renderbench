import type { ExperimentConfig } from "@renderbench/core";
import { describe, expect, it } from "vitest";
import { formatChange, formatP } from "./format.ts";
import {
	boxStats,
	compareRows,
	conditionGrid,
	heatBins,
	parseFilters,
	type Sample,
} from "./view.ts";

const config: ExperimentConfig = {
	name: "t",
	strategies: ["ssr", "ssg"],
	pages: ["list", "product"],
	networkProfiles: ["none", "slow-3g"],
	cpuSlowdowns: [1, 4],
	latenciesMs: [0, 300],
	cacheModes: ["cold"],
	repetitions: 3,
	warmupRounds: 0,
};

const sample = (over: Partial<Sample>): Sample => ({
	strategy: "ssr",
	page: "list",
	networkProfile: "none",
	cpuSlowdown: 1,
	latencyMs: 0,
	cacheMode: "cold",
	error: null,
	lcp: 100,
	fcp: 50,
	ttfb: 10,
	cls: 0,
	inp: null,
	tbt: null,
	...over,
});

describe("parseFilters", () => {
	it("accepts configured values and falls back to the first one otherwise", () => {
		expect(
			parseFilters(config, {
				page: "product",
				metric: "ttfb",
				cpu: "4",
				latency: "300",
			}),
		).toEqual({
			page: "product",
			metric: "ttfb",
			cpu: 4,
			latency: 300,
			cache: "cold",
		});
		expect(
			parseFilters(config, {
				page: "x",
				metric: ["lcp", "x"],
				cpu: "2",
				latency: "'; drop",
			}),
		).toEqual({
			page: "list",
			metric: "lcp",
			cpu: 1,
			latency: 0,
			cache: "cold",
		});
	});
});

describe("boxStats", () => {
	it("uses type 7 quartiles and Tukey whiskers", () => {
		const box = boxStats([1, 2, 3, 4, 5, 6, 7, 8, 100]);
		expect(box).toMatchObject({
			n: 9,
			q1: 3,
			median: 5,
			q3: 7,
			low: 1,
			high: 8,
			outliers: [100],
			max: 100,
		});
	});
	it("is null for no values", () => {
		expect(boxStats([])).toBeNull();
	});
});

describe("heatBins", () => {
	it("bins relative to the column's best median", () => {
		expect(heatBins([100, 105, 120, 140, 199, 200, null])).toEqual([
			0,
			0,
			1,
			2,
			3,
			4,
			null,
		]);
	});
	it("treats a zero best as fastest and anything else as the top bin", () => {
		expect(heatBins([0, 0.01])).toEqual([0, 4]);
		expect(heatBins([null])).toEqual([null]);
	});
});

describe("conditionGrid", () => {
	it("keeps the selected condition, skips errors and counts them", () => {
		const samples = [
			sample({ lcp: 100 }),
			sample({ lcp: 300 }),
			sample({ error: "timeout", lcp: null }),
			sample({ strategy: "ssg", lcp: 50 }),
			sample({ strategy: "ssg", lcp: 999, cpuSlowdown: 4 }),
		];
		const grid = conditionGrid(config, samples, parseFilters(config, {}));
		const [ssr, ssg] = grid.map((row) => row[0]);
		expect(ssr).toMatchObject({ failed: 1, bin: 4 });
		expect(ssr?.box?.median).toBe(200);
		expect(ssg).toMatchObject({ failed: 0, bin: 0 });
		expect(ssg?.box?.n).toBe(1);
		expect(grid[0]?.[1]).toMatchObject({ box: null, bin: null });
	});
});

describe("compareRows", () => {
	it("compares shared combinations and counts the rest as skipped", () => {
		const a = [1, 2, 3, 4, 5].map((lcp) => sample({ lcp }));
		const b = [
			...[6, 7, 8, 9, 10].map((lcp) => sample({ lcp })),
			sample({ strategy: "ssg" }),
		];
		const { rows, skipped } = compareRows(a, b, "lcp");
		expect(skipped).toBe(1);
		expect(rows).toHaveLength(1);
		expect(rows[0]).toMatchObject({
			strategy: "ssr",
			delta: 1,
			magnitude: "large",
		});
		expect(rows[0]?.change).toBeCloseTo(8 / 3 - 1);
		expect(rows[0]?.p).toBeLessThan(0.05);
		expect(rows[0]?.pHolm).toBe(rows[0]?.p);
	});

	it("orders rows by condition, then strategy", () => {
		const both = [
			sample({ strategy: "ssr", networkProfile: "slow-3g" }),
			sample({ strategy: "csr", networkProfile: "slow-3g" }),
			sample({ strategy: "ssr", networkProfile: "none" }),
		];
		const { rows } = compareRows(both, both, "lcp");
		expect(rows.map((r) => `${r.networkProfile} ${r.strategy}`)).toEqual([
			"none ssr",
			"slow-3g csr",
			"slow-3g ssr",
		]);
	});
});

describe("format", () => {
	it("formats p-values and changes", () => {
		expect(formatP(0.0001)).toBe("< 0.001");
		expect(formatP(Number.NaN)).toBe("—");
		expect(formatChange(0.1234)).toBe("+12.3%");
		expect(formatChange(-0.5)).toBe("−50.0%");
	});
});
