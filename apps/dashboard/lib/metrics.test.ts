import { describe, expect, test } from "vitest";
import { rating } from "./metrics.ts";
import { boxStats, type Cell, finding } from "./view.ts";

test("rating uses the web.dev limits, inclusive of the good bound", () => {
	expect(rating("lcp", 2500)).toBe("good");
	expect(rating("lcp", 2501)).toBe("needs-improvement");
	expect(rating("lcp", 4001)).toBe("poor");
	expect(rating("cls", 0.1)).toBe("good");
	expect(rating("tbt", 700)).toBe("poor");
});

const cell = (strategy: Cell["strategy"], values: number[]): Cell => ({
	strategy,
	network: "none",
	values,
	box: boxStats(values),
	failed: 0,
	bin: null,
});

describe("finding", () => {
	test("fastest strategy, ratios and Holm-corrected tests against it", () => {
		const fast = Array.from({ length: 20 }, (_, i) => 100 + i);
		const slow = fast.map((v) => v * 3);
		const same = fast.map((v) => v + 0.5);
		const result = finding([
			cell("csr", slow),
			cell("ssg", fast),
			cell("isr", same),
			cell("ppr", []),
		]);
		expect(result?.fastest.strategy).toBe("ssg");
		expect(result?.kruskalP).toBeLessThan(0.001);
		expect(result?.others.map((o) => o.cell.strategy)).toEqual(["isr", "csr"]);
		const [isr, csr] = result?.others ?? [];
		expect(csr?.ratio).toBeCloseTo(3);
		expect(csr?.pHolm).toBeLessThan(0.05);
		expect(csr?.magnitude).toBe("large");
		expect(isr?.pHolm).toBeGreaterThan(0.05);
	});
	test("null with fewer than two strategies with data", () => {
		expect(finding([cell("ssg", [1]), cell("csr", [])])).toBeNull();
	});
});
