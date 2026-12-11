import {
	type Combination,
	type ExperimentConfig,
	mulberry32,
} from "@renderbench/core";

export type PlannedMeasurement = {
	/** Global position in the plan; the resume key. */
	index: number;
	/** Round number counted from the first warm-up round. */
	round: number;
	/** Position within the round. */
	position: number;
	warmup: boolean;
	combination: Combination;
};

/** Cartesian product of all dimensions, in a fixed dimension order so the result is stable. */
export function combinations(config: ExperimentConfig): Combination[] {
	return config.strategies.flatMap((strategy) =>
		config.pages.flatMap((page) =>
			config.networkProfiles.flatMap((networkProfile) =>
				config.cpuSlowdowns.flatMap((cpuSlowdown) =>
					config.latenciesMs.flatMap((latencyMs) =>
						config.cacheModes.map((cacheMode) => ({
							strategy,
							page,
							networkProfile,
							cpuSlowdown,
							latencyMs,
							cacheMode,
						})),
					),
				),
			),
		),
	);
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
	const result = [...items];
	for (let i = result.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[result[i], result[j]] = [result[j] as T, result[i] as T];
	}
	return result;
}

/**
 * Warm-up rounds first, then measured rounds; each round is every item once, in an order shuffled by a PRNG
 * seeded from the experiment seed and the round number (REQ-RUN-001, -002; shared with URL mode, REQ-URL-002).
 */
export function rounds<T>(
	items: readonly T[],
	{ warmupRounds, repetitions }: { warmupRounds: number; repetitions: number },
	seed: number,
): (Omit<PlannedMeasurement, "combination"> & { item: T })[] {
	const result: (Omit<PlannedMeasurement, "combination"> & { item: T })[] = [];
	for (let round = 0; round < warmupRounds + repetitions; round++) {
		shuffled(items, mulberry32(seed + round)).forEach((item, position) => {
			result.push({
				index: result.length,
				round,
				position,
				warmup: round < warmupRounds,
				item,
			});
		});
	}
	return result;
}

export function plan(
	config: ExperimentConfig,
	seed: number,
): PlannedMeasurement[] {
	return rounds(combinations(config), config, seed).map(
		({ item, ...step }) => ({ ...step, combination: item }),
	);
}

export function generateSeed(): number {
	return crypto.getRandomValues(new Uint32Array(1))[0] as number;
}
