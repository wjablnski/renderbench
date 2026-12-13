import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { Combination } from "@renderbench/core";
import { combinations } from "@renderbench/runner";
import { describe, expect, test } from "vitest";
import { partState, produced, unfinished } from "./experiment.ts";
import { loadExperiment } from "./load-experiment.ts";

describe("unfinished", () => {
	test("newest partial of this experiment without a final result", () => {
		const files = [
			"2026-12-01T10-00-00Z-thesis.partial.jsonl",
			"2026-12-01T10-00-00Z-thesis.json",
			"2026-12-02T10-00-00Z-thesis.partial.jsonl",
			"2026-12-03T10-00-00Z-smoke.partial.jsonl",
			"2026-12-04T10-00-00Z-my-thesis.partial.jsonl",
		];
		expect(unfinished(files, "thesis")).toBe(
			"2026-12-02T10-00-00Z-thesis.partial.jsonl",
		);
		expect(unfinished(files.slice(0, 2), "thesis")).toBeUndefined();
	});
});

describe("produced", () => {
	const before = ["2026-12-01T10-00-00Z-thesis.json"];
	test("a new run's result", () => {
		const after = [
			...before,
			"2026-12-05T10-00-00Z-thesis.json",
			"2026-12-05T10-00-00Z-thesis-report",
		];
		expect(produced(before, after, "thesis", undefined)).toBe(
			"2026-12-05T10-00-00Z-thesis.json",
		);
		expect(produced(before, before, "thesis", undefined)).toBeUndefined();
	});
	test("a resumed run's result keeps the partial's stamp", () => {
		const partial = "2026-12-02T10-00-00Z-thesis.partial.jsonl";
		expect(
			produced(
				[partial],
				[partial, "2026-12-02T10-00-00Z-thesis.json"],
				"thesis",
				partial,
			),
		).toBe("2026-12-02T10-00-00Z-thesis.json");
		expect(produced([partial], [partial], "thesis", partial)).toBeUndefined();
	});
});

describe("partState", () => {
	test("done with a result, started with only a partial, otherwise to do", () => {
		const files = [
			"2026-12-01T10-00-00Z-thesis-1-none.partial.jsonl",
			"2026-12-01T10-00-00Z-thesis-1-none.json",
			"2026-12-02T10-00-00Z-thesis-2-fast-4g.partial.jsonl",
		];
		expect(partState(files, "thesis-1-none")).toBe("done");
		expect(partState(files, "thesis-2-fast-4g")).toBe("started");
		expect(partState(files, "thesis-3-slow-3g-cpu1-cold")).toBe("to do");
	});
});

test("the thesis parts together are exactly the full thesis design", async () => {
	const root = join(import.meta.dirname, "../../../experiments");
	const key = (c: Combination) => JSON.stringify(c);
	const full = await loadExperiment(join(root, "thesis.ts"));
	if (!full.ok) throw new Error(full.problems.join());
	const parts = readdirSync(join(root, "thesis"));
	expect(parts).toHaveLength(6);
	const fromParts: string[] = [];
	for (const part of parts) {
		const loaded = await loadExperiment(join(root, "thesis", part));
		if (!loaded.ok) throw new Error(loaded.problems.join());
		const { name, ...rest } = loaded.config;
		const { name: _, ...design } = full.config;
		// Same protocol in every part; only the conditions are narrowed.
		expect(rest.repetitions).toBe(design.repetitions);
		expect(rest.warmupRounds).toBe(design.warmupRounds);
		expect(rest.strategies).toEqual(design.strategies);
		expect(name).toMatch(/^thesis-\d-/);
		fromParts.push(...combinations(loaded.config).map(key));
	}
	expect(new Set(fromParts).size).toBe(fromParts.length);
	expect(fromParts.sort()).toEqual(combinations(full.config).map(key).sort());
});
