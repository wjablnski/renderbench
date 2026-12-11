import { describe, expect, it } from "vitest";
import { niceTicks } from "./charts.tsx";

describe("niceTicks", () => {
	it("covers the maximum with round steps", () => {
		expect(niceTicks(2006)).toEqual([0, 500, 1000, 1500, 2000, 2500]);
		expect(niceTicks(0.042)).toEqual([0, 0.01, 0.02, 0.03, 0.04, 0.05]);
		expect(niceTicks(100)).toEqual([0, 20, 40, 60, 80, 100]);
		expect(niceTicks(0)).toEqual([0, 1]);
	});
});
