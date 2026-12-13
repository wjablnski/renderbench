import type {
	BuildStats,
	Environment,
	ExperimentConfig,
} from "@renderbench/core";
import { schema } from "@renderbench/db";
import { and, desc, eq, sql } from "drizzle-orm";
import { database } from "./db.ts";
import type { Sample } from "./view.ts";

const { experiments, runs, measurements, buildStats } = schema;

// Read-only queries (NFR-DASH-003).

export type ExperimentSummary = Awaited<
	ReturnType<typeof listExperiments>
>[number];

export function listExperiments() {
	const count = (where: string) =>
		sql<number>`(select count(*)::int from measurements m join runs r on r.id = m.run_id where r.experiment_id = "experiments"."id"${sql.raw(where)})`;
	return database()
		.select({
			id: experiments.id,
			name: experiments.name,
			startedAt: experiments.startedAt,
			finishedAt: experiments.finishedAt,
			dirty: sql<boolean>`(${experiments.environment}->>'dirty')::boolean`,
			interruptions: sql<number>`jsonb_array_length(${experiments.interruptions})`,
			combinations: sql<number>`(select count(*)::int from runs r where r.experiment_id = "experiments"."id")`,
			measurements: count(""),
			failed: count(" and m.error is not null"),
		})
		.from(experiments)
		.orderBy(desc(experiments.startedAt));
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The experiment, or null for an unknown or malformed id (REQ-DASH-007). */
export async function getExperiment(id: string) {
	if (!UUID.test(id)) return null;
	const [row] = await database()
		.select()
		.from(experiments)
		.where(eq(experiments.id, id));
	if (!row) return null;
	return {
		...row,
		config: row.config as ExperimentConfig,
		environment: row.environment as Environment,
		interruptions: row.interruptions as { resumedAt: string }[],
	};
}

export type Experiment = NonNullable<Awaited<ReturnType<typeof getExperiment>>>;

/** All measurements of one experiment, optionally only one page. */
export async function getSamples(
	experimentId: string,
	page?: string,
): Promise<Sample[]> {
	const rows = await database()
		.select({
			strategy: runs.strategy,
			page: runs.page,
			networkProfile: runs.networkProfile,
			cpuSlowdown: runs.cpuSlowdown,
			latencyMs: runs.latencyMs,
			cacheMode: runs.cacheMode,
			error: measurements.error,
			lcp: measurements.lcp,
			fcp: measurements.fcp,
			ttfb: measurements.ttfb,
			cls: measurements.cls,
			inp: measurements.inp,
			tbt: measurements.tbt,
		})
		.from(measurements)
		.innerJoin(runs, eq(runs.id, measurements.runId))
		.where(
			and(
				eq(runs.experimentId, experimentId),
				page === undefined ? undefined : eq(runs.page, page),
			),
		);
	// The upload validated these columns against the shared schema (006).
	return rows as Sample[];
}

/** The newest build-stats upload (design D8). */
export async function latestBuildStats() {
	const [row] = await database()
		.select()
		.from(buildStats)
		.orderBy(desc(buildStats.createdAt))
		.limit(1);
	return row
		? {
				createdAt: row.createdAt,
				environment: row.environment as BuildStats["environment"],
				routes: row.routes as BuildStats["routes"],
			}
		: null;
}

/** Every measurement of one experiment with all its columns, for the downloads. */
export function getMeasurementRows(experimentId: string) {
	return database()
		.select({
			index: measurements.index,
			round: measurements.round,
			position: measurements.position,
			startedAt: measurements.startedAt,
			durationMs: measurements.durationMs,
			strategy: runs.strategy,
			page: runs.page,
			networkProfile: runs.networkProfile,
			cpuSlowdown: runs.cpuSlowdown,
			latencyMs: runs.latencyMs,
			cacheMode: runs.cacheMode,
			error: measurements.error,
			lcp: measurements.lcp,
			cls: measurements.cls,
			fcp: measurements.fcp,
			ttfb: measurements.ttfb,
			inp: measurements.inp,
			tbt: measurements.tbt,
		})
		.from(measurements)
		.innerJoin(runs, eq(runs.id, measurements.runId))
		.where(eq(runs.experimentId, experimentId));
}
