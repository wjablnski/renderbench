import type { ExperimentConfig } from "@renderbench/core";
import { describe, expect, test } from "vitest";
import { defineExperiment } from "./experiment.ts";
import { combinations, generateSeed, plan } from "./plan.ts";

const config = defineExperiment({
	name: "test",
	strategies: ["csr", "ssr", "ppr"],
	pages: ["list", "product"],
	networkProfiles: ["none", "slow-3g"],
	cpuSlowdowns: [1, 4],
	latenciesMs: [0, 300],
	cacheModes: ["cold", "warm"],
	repetitions: 3,
	warmupRounds: 2,
});
const perRound = 3 * 2 * 2 * 2 * 2 * 2;
const key = (c: object) => JSON.stringify(c);

describe("plan", () => {
	const result = plan(config, 42);

	test("has every round, warm-ups first, with consecutive indexes", () => {
		expect(result).toHaveLength(perRound * 5);
		expect(result.map((m) => m.index)).toEqual(result.map((_, i) => i));
		expect(result.filter((m) => m.warmup)).toHaveLength(perRound * 2);
		expect(result.slice(0, perRound * 2).every((m) => m.warmup)).toBe(true);
	});

	test("measures every combination exactly once per round", () => {
		const expected = combinations(config).map(key).sort();
		for (let round = 0; round < 5; round++) {
			const inRound = result.filter((m) => m.round === round);
			expect(inRound.map((m) => m.position)).toEqual(inRound.map((_, i) => i));
			expect(inRound.map((m) => key(m.combination)).sort()).toEqual(expected);
		}
	});

	test("shuffles each round differently", () => {
		const order = (round: number) =>
			result.filter((m) => m.round === round).map((m) => key(m.combination));
		expect(order(0)).not.toEqual(order(1));
		expect(order(0)).not.toEqual(combinations(config).map(key));
	});

	test("is deterministic for a seed and differs between seeds", () => {
		expect(plan(config, 42)).toEqual(result);
		expect(plan(config, 43)).not.toEqual(result);
	});

	test("keeps the order pinned, so a code change cannot silently alter plans", () => {
		const small: ExperimentConfig = {
			...config,
			strategies: ["csr", "ssr", "ssg", "isr", "rsc-streaming", "ppr"],
			pages: ["list"],
			networkProfiles: ["none"],
			cpuSlowdowns: [1],
			latenciesMs: [0],
			cacheModes: ["cold"],
			repetitions: 1,
			warmupRounds: 0,
		};
		expect(plan(small, 42).map((m) => m.combination.strategy)).toEqual([
			"ssr",
			"csr",
			"rsc-streaming",
			"ppr",
			"ssg",
			"isr",
		]);
	});
});

test("generateSeed returns a 32-bit unsigned integer", () => {
	const seed = generateSeed();
	expect(Number.isInteger(seed)).toBe(true);
	expect(seed).toBeGreaterThanOrEqual(0);
	expect(seed).toBeLessThanOrEqual(0xffff_ffff);
});
