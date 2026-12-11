import { appendFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
	type ExperimentConfig,
	type ExperimentResult,
	ExperimentResultSchema,
	type HostEnvironment,
	type Measurement,
} from "@renderbench/core";
import { type Browser, chromium } from "playwright";
import { setLatency } from "./control.ts";
import { collectEnvironment } from "./environment.ts";
import { measure, pagePath } from "./measure.ts";
import {
	headerLine,
	measurementLine,
	readPartial,
	resumeLine,
	resumeMismatch,
} from "./partial.ts";
import { plan } from "./plan.ts";
import { estimate, formatDuration, progressLine } from "./progress.ts";

export type Urls = { shop: string; ppr: string; api: string };

export type RunOptions = {
	config: ExperimentConfig;
	seed: number;
	host: HostEnvironment;
	urls: Urls;
	resultsDir: string;
	/** Partial file to continue (REQ-RUN-021). */
	resume?: string;
	log?: (line: string) => void;
};

export type RunResult = { path: string; failed: number };

const PROGRESS_EVERY_MS = 60_000;

/** Full Chromium in its new headless mode (design D4). */
export const launchBrowser = (): Promise<Browser> =>
	chromium.launch({ channel: "chromium" });

/** REQ-RUN-012: every service must answer before anything is measured. */
export async function checkServices(urls: Urls): Promise<void> {
	const targets = [`${urls.api}/__control`, `${urls.shop}/`, `${urls.ppr}/`];
	const problems: string[] = [];
	for (const url of targets) {
		try {
			const response = await fetch(url, {
				signal: AbortSignal.timeout(10_000),
			});
			if (!response.ok) problems.push(`${url} returned ${response.status}`);
		} catch (error) {
			problems.push(`${url} is unreachable (${error})`);
		}
	}
	if (problems.length > 0) {
		throw new Error(`services not ready:\n  ${problems.join("\n  ")}`);
	}
}

export const fileStamp = (date: Date) =>
	date
		.toISOString()
		.replace(/\.\d+Z$/, "Z")
		.replaceAll(":", "-");

export async function runExperiment(options: RunOptions): Promise<RunResult> {
	const { config, urls, resultsDir, log = console.log } = options;
	await checkServices(urls);

	const probe = await launchBrowser();
	const environment = await collectEnvironment(options.host, probe).finally(
		() => probe.close(),
	);

	let partialPath: string;
	let seed = options.seed;
	let startedAt = new Date().toISOString();
	const measurements: Measurement[] = [];
	const interruptions: { resumedAt: string }[] = [];

	if (options.resume) {
		partialPath = options.resume;
		const partial = readPartial(partialPath);
		const mismatch = resumeMismatch(partial.header, config, environment);
		if (mismatch.length > 0) {
			throw new Error(
				`cannot resume ${partialPath}; these differ from the partial file:\n  ${mismatch.join("\n  ")}`,
			);
		}
		seed = partial.header.seed;
		startedAt = partial.header.startedAt;
		measurements.push(...partial.measurements);
		interruptions.push(...partial.interruptions);
		const resumedAt = new Date().toISOString();
		interruptions.push({ resumedAt });
		appendFileSync(partialPath, resumeLine(resumedAt));
	} else {
		mkdirSync(resultsDir, { recursive: true });
		partialPath = join(
			resultsDir,
			`${fileStamp(new Date(startedAt))}-${config.name}.partial.jsonl`,
		);
		writeFileSync(
			partialPath,
			headerLine({ config, seed, environment, startedAt }),
			{ flag: "wx" },
		);
	}

	const steps = plan(config, seed);
	const next = Math.max(-1, ...measurements.map((m) => m.index)) + 1;
	// Warm-up rounds always run, also after a resume: a restart leaves servers and caches cold (REQ-RUN-022).
	const todo = steps.filter((s) => s.warmup || s.index >= next);
	const first = estimate(config);
	log(
		`${config.name}: ${first.combinations} combinations, ${first.loads} page loads, seed ${seed}, estimated ${formatDuration(first.durationMs)}`,
	);
	if (next > 0)
		log(`resuming at measurement ${next}; ${todo.length} loads left`);
	log(`partial results: ${partialPath}`);

	let failed = measurements.filter((m) => "error" in m).length;
	let latency: number | undefined;
	let spentMs = 0;
	let done = 0;
	let lastReport = Date.now();
	let browser: Browser | undefined;
	let round = -1;

	try {
		for (const step of todo) {
			if (step.round !== round) {
				// A fresh browser per round bounds memory growth over long runs (ADR-002).
				await browser?.close();
				browser = await launchBrowser();
				round = step.round;
			}
			const { combination } = step;
			const startedMs = Date.now();
			const at = new Date(startedMs).toISOString();
			let outcome: Awaited<ReturnType<typeof measure>>;
			try {
				if (latency !== combination.latencyMs) {
					await setLatency(urls.api, combination.latencyMs);
					latency = combination.latencyMs;
				}
				const base = combination.strategy === "ppr" ? urls.ppr : urls.shop;
				outcome = await measure(
					browser as Browser,
					base + pagePath(combination),
					combination,
				);
			} catch (error) {
				latency = undefined;
				outcome = { error: `latency control failed: ${error}` };
			}
			const durationMs = Date.now() - startedMs;
			spentMs += durationMs;
			done++;

			if (!step.warmup) {
				const measurement: Measurement = {
					index: step.index,
					round: step.round,
					position: step.position,
					startedAt: at,
					durationMs,
					combination,
					...outcome,
				};
				if ("error" in outcome) failed++;
				measurements.push(measurement);
				appendFileSync(partialPath, measurementLine(measurement));
			}

			if (Date.now() - lastReport >= PROGRESS_EVERY_MS) {
				lastReport = Date.now();
				log(progressLine(done, todo.length, failed, spentMs / done));
			}
		}
	} finally {
		await browser?.close();
	}

	const result: ExperimentResult = ExperimentResultSchema.parse({
		schemaVersion: 1,
		config,
		seed,
		startedAt,
		finishedAt: new Date().toISOString(),
		interruptions,
		environment,
		measurements,
	});
	const path = partialPath.replace(/\.partial\.jsonl$/, ".json");
	// `wx`: an existing result is never overwritten (REQ-RES-001).
	writeFileSync(path, `${JSON.stringify(result, null, "\t")}\n`, {
		flag: "wx",
	});
	rmSync(partialPath);
	log(`done: ${measurements.length} measurements, ${failed} failed → ${path}`);
	return { path, failed };
}
