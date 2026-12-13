import { describe, expect, test } from "vitest";
import { produced, unfinished } from "./experiment.ts";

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
