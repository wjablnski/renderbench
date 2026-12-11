import { createHash } from "node:crypto";
import type {
	BuildStats,
	Combination,
	ExperimentResult,
} from "@renderbench/core";
import { sql } from "drizzle-orm";
import type { Db } from "./client.ts";
import { buildStats, experiments, measurements, runs } from "./schema.ts";

/** The same file uploaded twice (REQ-UP-004). */
export class DuplicateUploadError extends Error {
	constructor() {
		super("this file has already been uploaded");
	}
}

/** Identity of an upload: SHA-256 of the canonical JSON of the validated value. */
export const contentHash = (value: unknown) =>
	createHash("sha256").update(JSON.stringify(value)).digest("hex");

const BATCH = 1000;
const comboKey = (c: Combination) =>
	JSON.stringify([
		c.strategy,
		c.page,
		c.networkProfile,
		c.cpuSlowdown,
		c.latencyMs,
		c.cacheMode,
	]);

/** Stores a result file in one transaction (REQ-UP-005) and refreshes the aggregates (REQ-DB-002). Returns its id. */
export async function saveExperiment(
	db: Db,
	result: ExperimentResult,
): Promise<string> {
	const id = await db.transaction(async (tx) => {
		const [experiment] = await tx
			.insert(experiments)
			.values({
				contentHash: contentHash(result),
				name: result.config.name,
				seed: result.seed,
				startedAt: result.startedAt,
				finishedAt: result.finishedAt,
				config: result.config,
				environment: result.environment,
				interruptions: result.interruptions,
			})
			.onConflictDoNothing({ target: experiments.contentHash })
			.returning({ id: experiments.id });
		if (!experiment) throw new DuplicateUploadError();

		const combos = new Map(
			result.measurements.map((m) => [comboKey(m.combination), m.combination]),
		);
		const runIds = new Map<string, string>();
		const combinations = [...combos.values()];
		for (let i = 0; i < combinations.length; i += BATCH) {
			const inserted = await tx
				.insert(runs)
				.values(
					combinations
						.slice(i, i + BATCH)
						.map((c) => ({ experimentId: experiment.id, ...c })),
				)
				.returning();
			for (const run of inserted)
				runIds.set(comboKey(run as Combination), run.id);
		}

		for (let i = 0; i < result.measurements.length; i += BATCH) {
			await tx.insert(measurements).values(
				result.measurements.slice(i, i + BATCH).map((m) => ({
					runId: runIds.get(comboKey(m.combination)) as string,
					index: m.index,
					round: m.round,
					position: m.position,
					startedAt: m.startedAt,
					durationMs: m.durationMs,
					...("metrics" in m ? m.metrics : { error: m.error }),
				})),
			);
		}
		return experiment.id;
	});
	// CONCURRENTLY: readers keep seeing the previous aggregates while this runs.
	await db.execute(sql`REFRESH MATERIALIZED VIEW CONCURRENTLY run_aggregates`);
	return id;
}

export async function saveBuildStats(
	db: Db,
	stats: BuildStats,
): Promise<string> {
	const [row] = await db
		.insert(buildStats)
		.values({
			contentHash: contentHash(stats),
			createdAt: stats.createdAt,
			environment: stats.environment,
			routes: stats.routes,
		})
		.onConflictDoNothing({ target: buildStats.contentHash })
		.returning({ id: buildStats.id });
	if (!row) throw new DuplicateUploadError();
	return row.id;
}
