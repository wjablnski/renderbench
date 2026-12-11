import { resolve } from "node:path";
import { parseArgs } from "node:util";
import {
	quantile,
	type UrlExperimentConfig,
	UrlExperimentConfigSchema,
	type UrlResult,
} from "@renderbench/core";

export const URLS_USAGE = `usage: rbench urls <url>... [--network none|fast-4g|slow-3g]... [--cpu <slowdown>]...
                   [--cache cold|warm]... [--repetitions <n>] [--warmup <n>] [--seed <n>] [--name <name>]`;

const int = (value: string | undefined) =>
	value === undefined
		? undefined
		: /^\d+$/.test(value)
			? Number(value)
			: Number.NaN;

/** Flags → validated configuration (REQ-URL-001, -004). */
export function parseUrlArgs(
	args: string[],
):
	| { ok: true; config: UrlExperimentConfig }
	| { ok: false; problems: string[] } {
	const parse = (a: string[]) =>
		parseArgs({
			args: a,
			allowPositionals: true,
			options: {
				network: { type: "string", multiple: true },
				cpu: { type: "string", multiple: true },
				cache: { type: "string", multiple: true },
				repetitions: { type: "string" },
				warmup: { type: "string" },
				seed: { type: "string" },
				name: { type: "string" },
			},
		});
	let parsed: ReturnType<typeof parse>;
	try {
		parsed = parse(args);
	} catch (error) {
		return {
			ok: false,
			problems: [error instanceof Error ? error.message : String(error)],
		};
	}
	const { positionals, values } = parsed;
	const result = UrlExperimentConfigSchema.safeParse({
		name: values.name ?? "urls",
		urls: positionals,
		networkProfiles: values.network ?? ["none"],
		cpuSlowdowns: (values.cpu ?? ["1"]).map(Number),
		cacheModes: values.cache ?? ["cold"],
		repetitions: int(values.repetitions) ?? 5,
		warmupRounds: int(values.warmup) ?? 1,
		seed: int(values.seed),
	});
	return result.success
		? { ok: true, config: result.data }
		: {
				ok: false,
				problems: result.error.issues.map(
					(i) => `${i.path.join(".") || "(root)"}: ${i.message}`,
				),
			};
}

const METRICS = ["lcp", "fcp", "ttfb", "cls", "tbt"] as const;

/** Median (IQR) per URL and condition, as printed after a run (REQ-URL-005). */
export function summaryLines(result: UrlResult): string[] {
	const label = (c: UrlResult["measurements"][number]["condition"]) =>
		`${c.url}  ${c.networkProfile}, cpu ${c.cpuSlowdown}×, ${c.cacheMode}`;
	// Groups in configuration order, not in the shuffled measurement order.
	const { config } = result;
	const groups = new Map<string, UrlResult["measurements"]>(
		config.urls.flatMap((url) =>
			config.networkProfiles.flatMap((networkProfile) =>
				config.cpuSlowdowns.flatMap((cpuSlowdown) =>
					config.cacheModes.map((cacheMode) => [
						label({ url, networkProfile, cpuSlowdown, cacheMode }),
						[],
					]),
				),
			),
		),
	);
	for (const m of result.measurements) groups.get(label(m.condition))?.push(m);
	const lines: string[] = [];
	for (const [key, ms] of groups) {
		const ok = ms.flatMap((m) => ("metrics" in m ? [m.metrics] : []));
		const cells = METRICS.map((metric) => {
			const values = ok.flatMap((m) => (m[metric] === null ? [] : [m[metric]]));
			if (values.length === 0) return `${metric.toUpperCase()} —`;
			const f = (v: number) =>
				metric === "cls" ? v.toFixed(3) : `${Math.round(v)} ms`;
			return `${metric.toUpperCase()} ${f(quantile(values, 0.5))} (IQR ${f(quantile(values, 0.75) - quantile(values, 0.25))})`;
		});
		lines.push(
			key,
			`  n = ${ok.length}, failed ${ms.length - ok.length}; ${cells.join("; ")}`,
		);
	}
	return lines;
}

/** `rbench urls` (feature 008). Returns the exit code. */
export async function urls(args: string[]): Promise<number> {
	const parsed = parseUrlArgs(args);
	if (!parsed.ok) {
		console.error(`${URLS_USAGE}\n\n  ${parsed.problems.join("\n  ")}`);
		return 1;
	}
	const { generateSeed, runUrls } = await import("@renderbench/runner");
	const { path, result } = await runUrls({
		config: parsed.config,
		seed: parsed.config.seed ?? generateSeed(),
		resultsDir: resolve("results"),
	});
	console.log(["", ...summaryLines(result), "", `result: ${path}`].join("\n"));
	return 0;
}
