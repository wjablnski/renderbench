import { describe, expect, test } from "vitest";
import reference from "./stats.reference.json" with { type: "json" };
import {
	bootstrapMedianCi,
	chi2Sf,
	cliffsDelta,
	holm,
	kruskalWallis,
	mannWhitneyU,
	median,
	normalSf,
	quantile,
	summarize,
} from "./stats.ts";

// Reference values come from SciPy (scripts/reference-stats.py), constitution §3.4.
const close = (actual: number, expected: number, relative = 1e-6) =>
	expect(Math.abs(actual - expected)).toBeLessThanOrEqual(
		Math.max(relative * Math.abs(expected), 1e-12),
	);

describe(`against ${reference.generator}`, () => {
	test("quantiles", () => {
		for (const { x, q, value } of reference.quantiles)
			close(quantile(x, q), value, 1e-12);
	});

	test("Kruskal–Wallis", () => {
		for (const { groups, h, p } of reference.kruskal) {
			const result = kruskalWallis(groups);
			close(result.h, h, 1e-10);
			close(result.p, p);
		}
	});

	test("Mann–Whitney U", () => {
		for (const { x, y, u, p } of reference.mannwhitneyu) {
			const result = mannWhitneyU(x, y);
			close(result.u, u, 1e-12);
			close(result.p, p);
		}
	});

	test("χ² and normal tails", () => {
		for (const { x, df, p } of reference.chi2Sf) close(chi2Sf(x, df), p);
		for (const { z, p } of reference.normalSf) close(normalSf(z), p);
	});
});

test("median of an empty sample throws", () => {
	expect(() => median([])).toThrow();
});

describe("bootstrapMedianCi", () => {
	const xs = [120, 95, 101, 180, 99, 130, 87, 110, 140, 105, 98, 160];

	test("is reproducible from the seed and brackets the median", () => {
		const ci = bootstrapMedianCi(xs, 7);
		expect(bootstrapMedianCi(xs, 7)).toEqual(ci);
		expect(ci[0]).toBeLessThanOrEqual(median(xs));
		expect(ci[1]).toBeGreaterThanOrEqual(median(xs));
	});

	test("collapses for constant data and a single value", () => {
		expect(bootstrapMedianCi([5, 5, 5], 1)).toEqual([5, 5]);
		expect(bootstrapMedianCi([42], 1)).toEqual([42, 42]);
	});

	test("summarize", () => {
		const s = summarize([1, 2, 3, 4], 1);
		expect(s).toMatchObject({ n: 4, median: 2.5, p75: 3.25, iqr: 1.5 });
	});
});

test("Holm adjustment (hand-computed)", () => {
	// sorted 0.01, 0.02, 0.03, 0.04 → 0.04, 0.06, 0.06, 0.06 (monotone)
	expect(holm([0.04, 0.01, 0.03, 0.02]).map((p) => +p.toFixed(10))).toEqual([
		0.06, 0.04, 0.06, 0.06,
	]);
	expect(holm([0.5, Number.NaN, 0.9])).toEqual([1, Number.NaN, 1]);
});

test("Cliff's delta (hand-computed) and magnitudes", () => {
	expect(cliffsDelta([1, 2, 3], [1, 2, 3])).toEqual({
		delta: 0,
		magnitude: "negligible",
	});
	expect(cliffsDelta([4, 5], [1, 2])).toEqual({ delta: 1, magnitude: "large" });
	// pairs: (1,2)<, (1,3)<, (3,2)>, (3,3)= → (1 − 2) / 4
	expect(cliffsDelta([1, 3], [2, 3]).delta).toBe(-0.25);
	expect(cliffsDelta([1, 3], [2, 3]).magnitude).toBe("small");
});

test("Kruskal–Wallis and Mann–Whitney return NaN p when all values tie", () => {
	expect(
		kruskalWallis([
			[1, 1],
			[1, 1],
		]).p,
	).toBeNaN();
	expect(mannWhitneyU([1, 1], [1, 1]).p).toBeNaN();
});
