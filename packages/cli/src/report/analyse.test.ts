import { ExperimentResultSchema } from "@renderbench/core";
import { fixtureResult } from "@renderbench/core/fixture";
import { expect, test } from "vitest";
import { analyse } from "./analyse.ts";
import { toCsv } from "./csv.ts";

const result = ExperimentResultSchema.parse(fixtureResult());

test("analyses each metric of each condition", () => {
	const [condition, ...rest] = analyse(result);
	expect(rest).toEqual([]);
	expect(condition?.condition).toEqual({
		page: "product",
		networkProfile: "none",
		cpuSlowdown: 1,
		latencyMs: 300,
		cacheMode: "cold",
	});
	const lcp = condition?.metrics.find((m) => m.metric === "lcp");
	expect(
		lcp?.strategies.map((s) => [s.strategy, s.failed, s.summary?.n]),
	).toEqual([
		["ssr", 1, 5],
		["ssg", 0, 6],
	]);
	expect(lcp?.strategies[1]?.summary?.median).toBe(102.5);
	expect(lcp?.kruskal?.p).toBeLessThan(0.05);
	expect(lcp?.pairs).toHaveLength(1);
	// ssr is always slower: every ssr value exceeds every ssg value.
	expect(lcp?.pairs[0]).toMatchObject({
		a: "ssr",
		b: "ssg",
		delta: 1,
		magnitude: "large",
	});
	expect(lcp?.pairs[0]?.pHolm).toBe(lcp?.pairs[0]?.p);
});

test("is deterministic (seeded bootstrap)", () => {
	expect(analyse(result)).toEqual(analyse(result));
});

test("CSV has one quoted-as-needed row per measurement", () => {
	const lines = toCsv(result.measurements).split("\r\n");
	expect(lines[0]).toBe(
		"index,round,position,startedAt,durationMs,strategy,page,networkProfile,cpuSlowdown,latencyMs,cacheMode,lcp,cls,fcp,ttfb,inp,tbt,error",
	);
	expect(toCsv(result.measurements)).toContain(
		'"timeout, ""slow""\nsecond line"\r\n',
	);
	expect(lines[2]).toBe(
		"1,0,1,2026-12-11T10:00:00.000Z,1000,ssg,product,none,1,300,cold,100,0,90,10,,0,",
	);
});
