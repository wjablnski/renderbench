import type { ExperimentResult } from "@renderbench/core";
import type { ConditionAnalysis, Metric, MetricAnalysis } from "./analyse.ts";
import type { Block } from "./render.ts";

const METRIC_NAMES: Record<Metric, string> = {
	lcp: "LCP — Largest Contentful Paint (ms)",
	fcp: "FCP — First Contentful Paint (ms)",
	ttfb: "TTFB — Time to First Byte (ms)",
	cls: "CLS — Cumulative Layout Shift (unitless)",
	inp: "INP — Interaction to Next Paint (ms)",
	tbt: "TBT — Total Blocking Time, FCP to idle (ms)",
};

const value = (metric: Metric, v: number) =>
	metric === "cls" ? v.toFixed(3) : Math.round(v).toString();

export function formatP(p: number): string {
	if (Number.isNaN(p)) return "—";
	return p < 0.001 ? "< 0.001" : p.toPrecision(3);
}

const bytes = (n: number) => `${(n / 2 ** 30).toFixed(1)} GiB`;

export function conditionTitle(c: ConditionAnalysis["condition"]): string {
	const page = c.page === "list" ? "List page" : "Product page";
	return `${page} · network ${c.networkProfile} · CPU ${c.cpuSlowdown}× · API latency ${c.latencyMs} ms · ${c.cacheMode} cache`;
}

const HOW_TO_READ = [
	"n — how many measurements produced this metric; failed — measurements that did not finish (timeout or error) and are excluded.",
	"Median — the middle value: half of the page loads were faster, half slower. It is used instead of the average because a few very slow loads would distort an average.",
	"95 % CI — the range in which the true median very likely lies (bootstrap, 10 000 resamples). Overlapping ranges mean the strategies may not really differ.",
	"p75 — 75 % of loads were at least this fast (Google rates Core Web Vitals at p75). IQR — the spread of the middle half of the loads; smaller means more stable.",
	"Kruskal–Wallis — one test answering: does at least one strategy differ from the others? A p-value below 0.05 means yes, with 95 % confidence.",
	"Pairwise table — every pair of strategies compared with the Mann–Whitney U test. The p-value is Holm-corrected, because testing many pairs would otherwise produce false alarms. Significant = corrected p < 0.05.",
	"Cliff's δ — how big the difference is, from −1 to 1: the probability that the first strategy is slower minus the probability that it is faster. |δ| < 0.147 negligible, < 0.33 small, < 0.474 medium, otherwise large. A significant but negligible difference does not matter in practice.",
	"Lower — the strategy with the lower (better) median; lower is better for every metric here.",
];

function metricBlocks(analysis: MetricAnalysis): Block[] {
	const { metric } = analysis;
	const blocks: Block[] = [
		{ kind: "heading", level: 4, text: METRIC_NAMES[metric] },
		{
			kind: "table",
			caption: `${metric.toUpperCase()} by strategy`,
			head: ["Strategy", "n", "Failed", "Median", "95 % CI", "p75", "IQR"],
			numeric: [1, 2, 3, 5, 6],
			rows: analysis.strategies.map(({ strategy, failed, summary }) =>
				summary
					? [
							strategy,
							String(summary.n),
							String(failed),
							value(metric, summary.median),
							`${value(metric, summary.ci[0])} – ${value(metric, summary.ci[1])}`,
							value(metric, summary.p75),
							value(metric, summary.iqr),
						]
					: [strategy, "0", String(failed), "—", "—", "—", "—"],
			),
		},
	];
	if (analysis.kruskal) {
		const { h, df, p } = analysis.kruskal;
		blocks.push({
			kind: "paragraph",
			text: `Kruskal–Wallis: H = ${Number.isNaN(h) ? "—" : h.toFixed(2)}, df = ${df}, p ${formatP(p).startsWith("<") ? "" : "= "}${formatP(p)}${p < 0.05 ? " — the strategies differ." : " — no evidence that the strategies differ."}`,
		});
		const median = (s: string) =>
			analysis.strategies.find((x) => x.strategy === s)?.summary?.median ??
			Number.NaN;
		blocks.push({
			kind: "table",
			caption: `${metric.toUpperCase()} pairwise comparisons`,
			head: [
				"Pair",
				"Lower",
				"Holm p",
				"Cliff's δ",
				"Magnitude",
				"Significant",
			],
			numeric: [2, 3],
			rows: analysis.pairs.map((pair) => [
				`${pair.a} vs ${pair.b}`,
				median(pair.a) === median(pair.b)
					? "tie"
					: median(pair.a) < median(pair.b)
						? pair.a
						: pair.b,
				formatP(pair.pHolm),
				pair.delta.toFixed(2),
				pair.magnitude,
				pair.pHolm < 0.05 ? "yes" : "no",
			]),
		});
	} else {
		blocks.push({
			kind: "paragraph",
			text: "Not tested: fewer than two strategies have at least two values.",
		});
	}
	return blocks;
}

/** The whole report (REQ-REP-005, -006, design "Report layout"). */
export function buildReport(
	result: ExperimentResult,
	analysis: readonly ConditionAnalysis[],
): Block[] {
	const { config, environment: env } = result;
	const failed = result.measurements.filter((m) => "error" in m).length;
	const blocks: Block[] = [
		{ kind: "heading", level: 1, text: `renderbench report — ${config.name}` },
		{ kind: "heading", level: 2, text: "Experiment" },
		{
			kind: "list",
			items: [
				`Period: ${result.startedAt} – ${result.finishedAt}`,
				`Measurements: ${result.measurements.length} (${failed} failed); ${config.repetitions} repetitions after ${config.warmupRounds} warm-up rounds; seed ${result.seed}`,
				`Strategies: ${config.strategies.join(", ")}; pages: ${config.pages.join(", ")}`,
				`Network profiles: ${config.networkProfiles.join(", ")}; CPU slowdowns: ${config.cpuSlowdowns.map((c) => `${c}×`).join(", ")}; API latencies: ${config.latenciesMs.join(", ")} ms; cache modes: ${config.cacheModes.join(", ")}`,
				`Interruptions: ${result.interruptions.length === 0 ? "none" : result.interruptions.map((i) => `resumed ${i.resumedAt}`).join("; ")}`,
			],
		},
	];
	if (env.dirty) {
		blocks.push({
			kind: "paragraph",
			text: "Warning: the working tree had uncommitted changes, so the commit below does not fully describe the measured code.",
		});
	}
	blocks.push(
		{ kind: "heading", level: 2, text: "Environment" },
		{
			kind: "table",
			caption: "Software and host",
			head: ["Item", "Value"],
			rows: [
				["Commit", `${env.commit}${env.dirty ? " (dirty)" : ""}`],
				...Object.entries(env.versions).map(([name, version]) => [
					name,
					version,
				]),
				[
					"Docker",
					`${env.docker.version}, ${env.docker.cpus} CPUs, ${bytes(env.docker.memoryBytes)}, kernel ${env.docker.kernel}`,
				],
				[
					"Host",
					`${env.host.cpuModel.trim()}, ${env.host.logicalCores} logical cores, ${bytes(env.host.memoryBytes)}, ${env.host.os}`,
				],
				["Browser CPU calibration", `${env.cpuCalibrationMs.toFixed(1)} ms`],
			],
		},
		{
			kind: "table",
			caption: "Containers",
			head: ["Service", "CPU set", "Memory", "Image"],
			rows: Object.entries(env.containers).map(([name, c]) => [
				name,
				c.cpuset,
				bytes(c.memoryBytes),
				c.image,
			]),
		},
		{ kind: "heading", level: 2, text: "How to read this report" },
		{ kind: "list", items: HOW_TO_READ },
		{ kind: "heading", level: 2, text: "Results" },
	);
	for (const condition of analysis) {
		if (condition.metrics.length === 0) continue;
		blocks.push({
			kind: "heading",
			level: 3,
			text: conditionTitle(condition.condition),
		});
		for (const metric of condition.metrics)
			blocks.push(...metricBlocks(metric));
	}
	return blocks;
}
