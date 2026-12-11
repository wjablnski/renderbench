import { describe, expect, test } from "vitest";
import { totalBlockingTime } from "./measure.ts";

describe("totalBlockingTime (feature 009)", () => {
	test("counts the part of each long task after FCP beyond 50 ms", () => {
		const tasks = [
			[0, 200], // ends before FCP: ignored
			[250, 120], // straddles FCP at 300: 70 ms after FCP → 20 blocking
			[400, 50], // exactly 50 ms: 0
			[500, 180], // 130 blocking
		] as const;
		expect(totalBlockingTime(tasks, 300)).toBe(150);
	});
	test("is 0 without long tasks and null without FCP", () => {
		expect(totalBlockingTime([], 100)).toBe(0);
		expect(totalBlockingTime([[0, 500]], undefined)).toBeNull();
	});
});
