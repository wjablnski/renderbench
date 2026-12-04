import { expect, test } from "vitest";
import { mulberry32 } from "./random.ts";

test("the same seed yields the same sequence in [0, 1)", () => {
	const a = mulberry32(42);
	const b = mulberry32(42);
	const values = Array.from({ length: 1000 }, () => a());
	expect(values).toEqual(Array.from({ length: 1000 }, () => b()));
	expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
});

test("different seeds yield different sequences", () => {
	expect(mulberry32(1)()).not.toBe(mulberry32(2)());
});
