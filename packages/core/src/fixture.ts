import type {
	ExperimentResult,
	Measurement,
	Strategy,
} from "@renderbench/core";

/** A small valid result: ssr and ssg on the product page, one condition, `n` rounds; ssr's first load failed. */
export function fixtureResult(n = 6): ExperimentResult {
	const measurements: Measurement[] = [];
	const strategies: Strategy[] = ["ssr", "ssg"];
	for (let round = 0; round < n; round++) {
		strategies.forEach((strategy, position) => {
			const base = {
				index: measurements.length,
				round,
				position,
				startedAt: "2026-12-11T10:00:00.000Z",
				durationMs: 1000,
				combination: {
					strategy,
					page: "product",
					networkProfile: "none",
					cpuSlowdown: 1,
					latencyMs: 300,
					cacheMode: "cold",
				},
			} as const;
			if (strategy === "ssr" && round === 0) {
				measurements.push({ ...base, error: 'timeout, "slow"\nsecond line' });
			} else {
				const slow = strategy === "ssr" ? 300 : 0;
				measurements.push({
					...base,
					metrics: {
						lcp: 100 + slow + round,
						cls: 0,
						fcp: 90 + slow + round,
						ttfb: 10 + slow + round,
						inp: round % 2 === 0 ? null : 16,
						tbt: strategy === "csr" ? 120 + round : 0,
					},
				});
			}
		});
	}
	return {
		schemaVersion: 1,
		config: {
			name: "fixture",
			strategies,
			pages: ["product"],
			networkProfiles: ["none"],
			cpuSlowdowns: [1],
			latenciesMs: [300],
			cacheModes: ["cold"],
			repetitions: n,
			warmupRounds: 0,
		},
		seed: 1,
		startedAt: "2026-12-11T10:00:00.000Z",
		finishedAt: "2026-12-11T10:05:00.000Z",
		interruptions: [],
		environment: {
			commit: "a".repeat(40),
			dirty: true,
			docker: {
				version: "29.10.1",
				cpus: 12,
				memoryBytes: 2 ** 34,
				kernel: "6.18",
			},
			containers: {
				runner: { image: "sha256:1", cpuset: "7-10", memoryBytes: 2 ** 32 },
			},
			host: {
				cpuModel: "Test CPU",
				logicalCores: 12,
				memoryBytes: 2 ** 35,
				os: "Linux",
			},
			versions: {
				node: "26.14.0",
				next: "16.5.0",
				react: "19.3.1",
				playwright: "1.65.2",
				chromium: "159.0",
				webVitals: "6.2.3",
			},
			cpuCalibrationMs: 380,
		},
		measurements,
	};
}
