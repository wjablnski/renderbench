import {
	type CacheMode,
	type ExperimentResult,
	ExperimentResultSchema,
	type NetworkProfile,
	type Page,
	type Strategy,
} from "@renderbench/core";
import type { Experiment } from "./queries.ts";

export type MeasurementRow = {
	index: number;
	round: number;
	position: number;
	startedAt: string;
	durationMs: number;
	strategy: string;
	page: string;
	networkProfile: string;
	cpuSlowdown: number;
	latencyMs: number;
	cacheMode: string;
	error: string | null;
	lcp: number | null;
	cls: number | null;
	fcp: number | null;
	ttfb: number | null;
	inp: number | null;
	tbt: number | null;
};

const iso = (timestamp: string) => new Date(timestamp).toISOString();

/**
 * The experiment as a result file again (schema version 1), so anyone can rerun `rbench report` on downloaded data.
 * Validated before it leaves: a row that no longer fits the schema is an error, not a silently wrong file.
 */
export function toResult(
	experiment: Experiment,
	rows: readonly MeasurementRow[],
): ExperimentResult {
	return ExperimentResultSchema.parse({
		schemaVersion: 1,
		config: experiment.config,
		seed: experiment.seed,
		startedAt: iso(experiment.startedAt),
		finishedAt: iso(experiment.finishedAt),
		interruptions: experiment.interruptions,
		environment: experiment.environment,
		measurements: [...rows]
			.sort((a, b) => a.index - b.index)
			.map((r) => ({
				index: r.index,
				round: r.round,
				position: r.position,
				startedAt: iso(r.startedAt),
				durationMs: r.durationMs,
				combination: {
					strategy: r.strategy as Strategy,
					page: r.page as Page,
					networkProfile: r.networkProfile as NetworkProfile,
					cpuSlowdown: r.cpuSlowdown,
					latencyMs: r.latencyMs,
					cacheMode: r.cacheMode as CacheMode,
				},
				...(r.error === null
					? {
							metrics: {
								lcp: r.lcp,
								cls: r.cls,
								fcp: r.fcp,
								ttfb: r.ttfb,
								inp: r.inp,
								tbt: r.tbt,
							},
						}
					: { error: r.error }),
			})),
	});
}

/** `<stamp>-<name>`, the same name the runner gave the file. */
export const fileStem = (experiment: Experiment) =>
	`${iso(experiment.startedAt)
		.replace(/\.\d+Z$/, "Z")
		.replaceAll(":", "-")}-${experiment.name}`;
