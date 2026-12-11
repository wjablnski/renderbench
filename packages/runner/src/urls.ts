import { mkdirSync, writeFileSync } from "node:fs";
import os from "node:os";
import { join } from "node:path";
import {
	type UrlCondition,
	type UrlExperimentConfig,
	type UrlMeasurement,
	type UrlResult,
	UrlResultSchema,
} from "@renderbench/core";
import type { Browser } from "playwright";
import { cpuCalibrationMs, toolVersions } from "./environment.ts";
import { measureUrl } from "./measure.ts";
import { rounds } from "./plan.ts";
import { progressLine } from "./progress.ts";
import { fileStamp, launchBrowser } from "./run.ts";

/** Every URL under every condition, in a fixed order (the plan shuffles per round). */
export const urlConditions = (config: UrlExperimentConfig): UrlCondition[] =>
	config.urls.flatMap((url) =>
		config.networkProfiles.flatMap((networkProfile) =>
			config.cpuSlowdowns.flatMap((cpuSlowdown) =>
				config.cacheModes.map((cacheMode) => ({
					url,
					networkProfile,
					cpuSlowdown,
					cacheMode,
				})),
			),
		),
	);

/** Generic URL mode (REQ-URL-002, -005): same methodology as experiments, own result file. */
export async function runUrls(options: {
	config: UrlExperimentConfig;
	seed: number;
	resultsDir: string;
	log?: (line: string) => void;
}): Promise<{ path: string; result: UrlResult }> {
	const { config, seed, resultsDir, log = console.log } = options;
	const startedAt = new Date().toISOString();
	const probe = await launchBrowser();
	const environment = await cpuCalibrationMs(probe)
		.then((calibration) => ({
			host: {
				cpuModel: os.cpus()[0]?.model ?? "unknown",
				logicalCores: os.availableParallelism(),
				memoryBytes: os.totalmem(),
				os: `${os.type()} ${os.release()} ${os.arch()}`,
			},
			versions: toolVersions(probe),
			cpuCalibrationMs: calibration,
		}))
		.finally(() => probe.close());

	const steps = rounds(urlConditions(config), config, seed);
	log(`${config.name}: ${steps.length} page loads, seed ${seed}`);
	const measurements: UrlMeasurement[] = [];
	let browser: Browser | undefined;
	let round = -1;
	let failed = 0;
	try {
		for (const [done, step] of steps.entries()) {
			if (step.round !== round) {
				// A fresh browser per round, as in experiments (ADR-002).
				await browser?.close();
				browser = await launchBrowser();
				round = step.round;
			}
			const startedMs = Date.now();
			const outcome = await measureUrl(browser as Browser, step.item);
			if (!step.warmup) {
				if ("error" in outcome) failed++;
				measurements.push({
					index: step.index,
					round: step.round,
					position: step.position,
					startedAt: new Date(startedMs).toISOString(),
					durationMs: Date.now() - startedMs,
					condition: step.item,
					...outcome,
				});
			}
			if ((done + 1) % 10 === 0) {
				log(
					progressLine(
						done + 1,
						steps.length,
						failed,
						(Date.now() - Date.parse(startedAt)) / (done + 1),
					),
				);
			}
		}
	} finally {
		await browser?.close();
	}

	const result = UrlResultSchema.parse({
		schemaVersion: 1,
		kind: "urls",
		config,
		seed,
		startedAt,
		finishedAt: new Date().toISOString(),
		environment,
		measurements,
	});
	mkdirSync(resultsDir, { recursive: true });
	const path = join(
		resultsDir,
		`${fileStamp(new Date(startedAt))}-${config.name}.json`,
	);
	// `wx`: an existing result is never overwritten (REQ-RES-001).
	writeFileSync(path, `${JSON.stringify(result, null, "\t")}\n`, {
		flag: "wx",
	});
	return { path, result };
}
