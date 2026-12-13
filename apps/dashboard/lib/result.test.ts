import { fixtureResult } from "@renderbench/core/fixture";
import { expect, test } from "vitest";
import type { Experiment } from "./queries.ts";
import { fileStem, type MeasurementRow, toResult } from "./result.ts";

// Postgres hands timestamps back in its own text form, not ISO.
const pg = (iso: string) => iso.replace("T", " ").replace("Z", "+00");

test("toResult rebuilds the uploaded result file from database rows", () => {
	const result = fixtureResult(3);
	result.measurements[1] = {
		...result.measurements[1],
		metrics: undefined,
		error: "timeout",
	} as never;
	const experiment = {
		id: "00000000-0000-0000-0000-000000000000",
		name: result.config.name,
		seed: result.seed,
		config: result.config,
		environment: result.environment,
		interruptions: result.interruptions,
		startedAt: pg(result.startedAt),
		finishedAt: pg(result.finishedAt),
	} as unknown as Experiment;
	const rows: MeasurementRow[] = result.measurements
		.map((m) => {
			const metrics = "metrics" in m ? m.metrics : undefined;
			return {
				index: m.index,
				round: m.round,
				position: m.position,
				startedAt: pg(m.startedAt),
				durationMs: m.durationMs,
				...m.combination,
				error: "error" in m && m.error ? m.error : null,
				lcp: metrics?.lcp ?? null,
				cls: metrics?.cls ?? null,
				fcp: metrics?.fcp ?? null,
				ttfb: metrics?.ttfb ?? null,
				inp: metrics?.inp ?? null,
				tbt: metrics?.tbt ?? null,
			};
		})
		.reverse();
	const expected = JSON.parse(JSON.stringify(result));
	expect(toResult(experiment, rows)).toEqual(expected);
	expect(fileStem(experiment)).toMatch(
		new RegExp(
			`^\\d{4}-\\d\\d-\\d\\dT\\d\\d-\\d\\d-\\d\\dZ-${result.config.name}$`,
		),
	);
});
