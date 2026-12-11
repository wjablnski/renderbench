import {
	type Combination,
	cliffsDelta,
	type ExperimentResult,
	holm,
	kruskalWallis,
	type Magnitude,
	mannWhitneyU,
	type Strategy,
	type Summary,
	summarize,
} from "@renderbench/core";

export const METRICS = ["lcp", "fcp", "ttfb", "cls", "inp", "tbt"] as const;
export type Metric = (typeof METRICS)[number];

export type Condition = Omit<Combination, "strategy">;
export type StrategyStats = {
	strategy: Strategy;
	failed: number;
	summary: Summary | null;
};
export type PairStats = {
	a: Strategy;
	b: Strategy;
	u: number;
	p: number;
	pHolm: number;
	delta: number;
	magnitude: Magnitude;
};
export type MetricAnalysis = {
	metric: Metric;
	strategies: StrategyStats[];
	kruskal: { h: number; df: number; p: number } | null;
	pairs: PairStats[];
};
export type ConditionAnalysis = {
	condition: Condition;
	metrics: MetricAnalysis[];
};

const conditionKey = (c: Condition) =>
	[c.page, c.networkProfile, c.cpuSlowdown, c.latencyMs, c.cacheMode].join("|");

/** Conditions in the configuration's dimension order (strategy left out: strategies are compared within one). */
function conditions(config: ExperimentResult["config"]): Condition[] {
	return config.pages.flatMap((page) =>
		config.networkProfiles.flatMap((networkProfile) =>
			config.cpuSlowdowns.flatMap((cpuSlowdown) =>
				config.latenciesMs.flatMap((latencyMs) =>
					config.cacheModes.map((cacheMode) => ({
						page,
						networkProfile,
						cpuSlowdown,
						latencyMs,
						cacheMode,
					})),
				),
			),
		),
	);
}

/** Descriptive statistics, Kruskal–Wallis and Holm-corrected pairwise tests per condition and metric (REQ-REP-003, -004). */
export function analyse(result: ExperimentResult): ConditionAnalysis[] {
	const groups = new Map<string, ExperimentResult["measurements"]>();
	for (const m of result.measurements) {
		const key = `${m.combination.strategy}#${conditionKey(m.combination)}`;
		groups.set(key, [...(groups.get(key) ?? []), m]);
	}

	return conditions(result.config).map((condition, conditionIndex) => {
		const metrics: MetricAnalysis[] = [];
		METRICS.forEach((metric, metricIndex) => {
			const strategies = result.config.strategies.map(
				(strategy, strategyIndex) => {
					const measured =
						groups.get(`${strategy}#${conditionKey(condition)}`) ?? [];
					const values = measured.flatMap((m) =>
						"metrics" in m && m.metrics[metric] !== null
							? [m.metrics[metric]]
							: [],
					);
					// A stable, distinct bootstrap stream per sample (design D2).
					const seed =
						(result.seed +
							conditionIndex * 1000 +
							metricIndex * 100 +
							strategyIndex) >>>
						0;
					return {
						strategy,
						failed: measured.filter((m) => "error" in m).length,
						values,
						summary: values.length > 0 ? summarize(values, seed) : null,
					};
				},
			);
			if (strategies.every((s) => s.summary === null)) return;

			const testable = strategies.filter((s) => s.values.length >= 2);
			let kruskal: MetricAnalysis["kruskal"] = null;
			let pairs: PairStats[] = [];
			if (testable.length >= 2) {
				kruskal = kruskalWallis(testable.map((s) => s.values));
				const raw = testable.flatMap((a, i) =>
					testable.slice(i + 1).map((b) => ({
						a: a.strategy,
						b: b.strategy,
						...mannWhitneyU(a.values, b.values),
						...cliffsDelta(a.values, b.values),
					})),
				);
				const adjusted = holm(raw.map((pair) => pair.p));
				pairs = raw.map((pair, i) => ({
					...pair,
					pHolm: adjusted[i] as number,
				}));
			}
			metrics.push({
				metric,
				strategies: strategies.map(({ values: _, ...s }) => s),
				kruskal,
				pairs,
			});
		});
		return { condition, metrics };
	});
}
