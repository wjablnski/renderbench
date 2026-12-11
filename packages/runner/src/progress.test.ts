import { expect, test } from "vitest";
import { estimate, formatDuration, progressLine } from "./progress.ts";

test("formats durations", () => {
	expect(formatDuration(4_400)).toBe("4 s");
	expect(formatDuration(5 * 60_000)).toBe("5 min");
	expect(formatDuration((41 * 60 + 10) * 60_000)).toBe("41 h 10 min");
});

test("the thesis design has 576 combinations and 19 008 loads", () => {
	const { combinations, loads, durationMs } = estimate({
		name: "thesis",
		strategies: ["csr", "ssr", "ssg", "isr", "rsc-streaming", "ppr"],
		pages: ["list", "product"],
		networkProfiles: ["none", "fast-4g", "slow-3g"],
		cpuSlowdowns: [1, 4],
		latenciesMs: [0, 100, 300, 1000],
		cacheModes: ["cold", "warm"],
		repetitions: 30,
		warmupRounds: 3,
	});
	expect(combinations).toBe(576);
	expect(loads).toBe(19_008);
	expect(durationMs).toBeGreaterThan(0);
});

test("progress line", () => {
	expect(progressLine(25, 100, 2, 60_000)).toBe(
		"25/100 (25.0 %), 2 failed, ~1 h 15 min left",
	);
});
