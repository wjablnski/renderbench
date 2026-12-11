import type { ExperimentConfig, NetworkProfile } from "@renderbench/core";
import { combinations } from "./plan.ts";

// Rough per-load guesses from the first container runs (design D8); replaced by measured means once running.
const GUESS_MS: Record<NetworkProfile, number> = {
	none: 2_000,
	"fast-4g": 4_000,
	"slow-3g": 12_000,
};

export function formatDuration(ms: number): string {
	const minutes = Math.round(ms / 60_000);
	if (minutes >= 60) return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
	if (minutes >= 1) return `${minutes} min`;
	return `${Math.round(ms / 1000)} s`;
}

/** Combinations, total page loads (warm-ups included) and an estimated duration (REQ-CFG-005). */
export function estimate(config: ExperimentConfig): {
	combinations: number;
	loads: number;
	durationMs: number;
} {
	const all = combinations(config);
	const rounds = config.warmupRounds + config.repetitions;
	const perRound = all.reduce(
		(sum, c) =>
			sum + GUESS_MS[c.networkProfile] * (c.cacheMode === "warm" ? 1.3 : 1),
		0,
	);
	return {
		combinations: all.length,
		loads: all.length * rounds,
		durationMs: perRound * rounds,
	};
}

export function progressLine(
	done: number,
	total: number,
	failed: number,
	msPerLoad: number,
): string {
	const percent = ((done / total) * 100).toFixed(1);
	return `${done}/${total} (${percent} %), ${failed} failed, ~${formatDuration((total - done) * msPerLoad)} left`;
}
