import {
	type CacheMode,
	type Combination,
	cliffsDelta,
	type ExperimentConfig,
	holm,
	kruskalWallis,
	type Magnitude,
	mannWhitneyU,
	NETWORK_PROFILES,
	type NetworkProfile,
	type Page,
	quantileSorted,
	type Strategy,
} from "@renderbench/core";

export const METRICS = ["lcp", "fcp", "ttfb", "cls", "inp", "tbt"] as const;
export type Metric = (typeof METRICS)[number];

export const METRIC_LABELS: Record<Metric, string> = {
	lcp: "LCP — Largest Contentful Paint",
	fcp: "FCP — First Contentful Paint",
	ttfb: "TTFB — Time to First Byte",
	cls: "CLS — Cumulative Layout Shift",
	inp: "INP — Interaction to Next Paint",
	tbt: "TBT — Total Blocking Time",
};

/** One measurement with its combination, as read from the database. */
export type Sample = Combination & { error: string | null } & Record<
		Metric,
		number | null
	>;

export type Filters = {
	page: Page;
	metric: Metric;
	cpu: number;
	latency: number;
	cache: CacheMode;
};

type Params = Record<string, string | string[] | undefined>;

/** The value from `values` whose text equals the parameter, else the first one (NFR-DASH-003, design D5). */
function pick<T extends string | number>(
	values: readonly T[],
	raw: string | string[] | undefined,
): T {
	return values.find((v) => String(v) === raw) ?? (values[0] as T);
}

export function parseFilters(
	config: ExperimentConfig,
	params: Params,
): Filters {
	return {
		page: pick(config.pages, params.page),
		metric: pick(METRICS, params.metric),
		cpu: pick(config.cpuSlowdowns, params.cpu),
		latency: pick(config.latenciesMs, params.latency),
		cache: pick(config.cacheModes, params.cache),
	};
}

export const parseMetric = (params: Params): Metric =>
	pick(METRICS, params.metric);

export type Box = {
	n: number;
	q1: number;
	median: number;
	q3: number;
	/** Tukey whiskers: the furthest values within 1.5 IQR of the box. */
	low: number;
	high: number;
	outliers: number[];
	max: number;
};

export function boxStats(values: readonly number[]): Box | null {
	if (values.length === 0) return null;
	const sorted = [...values].sort((a, b) => a - b);
	const q1 = quantileSorted(sorted, 0.25);
	const q3 = quantileSorted(sorted, 0.75);
	const fence = 1.5 * (q3 - q1);
	const inside = sorted.filter((v) => v >= q1 - fence && v <= q3 + fence);
	return {
		n: sorted.length,
		q1,
		median: quantileSorted(sorted, 0.5),
		q3,
		low: inside[0] as number,
		high: inside.at(-1) as number,
		outliers: sorted.filter((v) => v < q1 - fence || v > q3 + fence),
		max: sorted.at(-1) as number,
	};
}

export const HEAT_THRESHOLDS = [1.1, 1.25, 1.5, 2] as const;

/** Bin 0–4 of each median relative to the smallest one in its column (design D2, D3); null stays null. */
export function heatBins(
	medians: readonly (number | null)[],
): (number | null)[] {
	const present = medians.filter((m): m is number => m !== null);
	if (present.length === 0) return medians.map(() => null);
	const best = Math.min(...present);
	return medians.map((m) => {
		if (m === null) return null;
		const ratio =
			best === 0 ? (m === 0 ? 1 : Number.POSITIVE_INFINITY) : m / best;
		const bin = HEAT_THRESHOLDS.findIndex((t) => ratio < t);
		return bin === -1 ? HEAT_THRESHOLDS.length : bin;
	});
}

export type Cell = {
	strategy: Strategy;
	network: NetworkProfile;
	/** Successful values of the metric, for the tests behind the findings. */
	values: number[];
	box: Box | null;
	failed: number;
	bin: number | null;
};

/** Strategy × network grid for one condition: box statistics and heatmap bin per cell. */
export function conditionGrid(
	config: ExperimentConfig,
	samples: readonly Sample[],
	filters: Filters,
): Cell[][] {
	const inCondition = samples.filter(
		(s) =>
			s.page === filters.page &&
			s.cpuSlowdown === filters.cpu &&
			s.latencyMs === filters.latency &&
			s.cacheMode === filters.cache,
	);
	const rows = config.strategies.map((strategy) =>
		config.networkProfiles.map((network): Cell => {
			const own = inCondition.filter(
				(s) => s.strategy === strategy && s.networkProfile === network,
			);
			const values = own.flatMap((s) => {
				const v = s[filters.metric];
				return s.error === null && v !== null ? [v] : [];
			});
			return {
				strategy,
				network,
				values,
				box: boxStats(values),
				failed: own.filter((s) => s.error !== null).length,
				bin: null,
			};
		}),
	);
	config.networkProfiles.forEach((_, column) => {
		const bins = heatBins(rows.map((row) => row[column]?.box?.median ?? null));
		rows.forEach((row, i) => {
			(row[column] as Cell).bin = bins[i] ?? null;
		});
	});
	return rows;
}

export type CompareRow = Combination & {
	a: Box;
	b: Box;
	/** Relative change of the median, B against A. */
	change: number;
	p: number;
	pHolm: number;
	/** Cliff's delta of B against A: positive means B tends to be larger. */
	delta: number;
	magnitude: Magnitude;
};

const KEYS = [
	"strategy",
	"page",
	"networkProfile",
	"cpuSlowdown",
	"latencyMs",
	"cacheMode",
] as const;
const comboKey = (c: Combination) => KEYS.map((k) => c[k]).join("|");

function valuesByCombination(samples: readonly Sample[], metric: Metric) {
	const groups = new Map<
		string,
		{ combination: Combination; values: number[] }
	>();
	for (const s of samples) {
		const key = comboKey(s);
		const group = groups.get(key) ?? {
			combination: Object.fromEntries(
				KEYS.map((k) => [k, s[k]]),
			) as Combination,
			values: [],
		};
		const v = s[metric];
		if (s.error === null && v !== null) group.values.push(v);
		groups.set(key, group);
	}
	return groups;
}

/** Combinations present in both experiments, with Holm-corrected Mann–Whitney tests (REQ-DASH-005, design D6). */
export function compareRows(
	a: readonly Sample[],
	b: readonly Sample[],
	metric: Metric,
): { rows: CompareRow[]; skipped: number } {
	const groupsA = valuesByCombination(a, metric);
	const groupsB = valuesByCombination(b, metric);
	const rows: Omit<CompareRow, "pHolm">[] = [];
	for (const [key, ga] of groupsA) {
		const gb = groupsB.get(key);
		const boxA = boxStats(ga.values);
		const boxB = gb && boxStats(gb.values);
		if (!gb || !boxA || !boxB) continue;
		const { delta, magnitude } = cliffsDelta(gb.values, ga.values);
		rows.push({
			...ga.combination,
			a: boxA,
			b: boxB,
			change: boxA.median === 0 ? Number.NaN : boxB.median / boxA.median - 1,
			p: mannWhitneyU(gb.values, ga.values).p,
			delta,
			magnitude,
		});
	}
	// Condition first, then strategy, so the rows of one condition sit together.
	rows.sort(
		(x, y) =>
			x.page.localeCompare(y.page) ||
			NETWORK_PROFILES.indexOf(x.networkProfile) -
				NETWORK_PROFILES.indexOf(y.networkProfile) ||
			x.cpuSlowdown - y.cpuSlowdown ||
			x.latencyMs - y.latencyMs ||
			x.cacheMode.localeCompare(y.cacheMode) ||
			x.strategy.localeCompare(y.strategy),
	);
	const adjusted = holm(rows.map((r) => r.p));
	const keys = new Set([...groupsA.keys(), ...groupsB.keys()]);
	return {
		rows: rows.map((r, i) => ({ ...r, pHolm: adjusted[i] as number })),
		skipped: keys.size - rows.length,
	};
}

export const ALPHA = 0.05;

export type Finding = {
	network: NetworkProfile;
	fastest: Cell & { box: Box };
	/** Kruskal–Wallis across strategies with data; NaN when every value is equal. */
	kruskalP: number;
	/** Every other strategy against the fastest: Mann–Whitney U, Holm-corrected within the network profile. */
	others: {
		cell: Cell & { box: Box };
		ratio: number;
		pHolm: number;
		delta: number;
		magnitude: Magnitude;
	}[];
};

/**
 * The plain-language summary of one network profile column: which strategy is fastest, how much slower the others
 * are and whether the differences are statistically significant (same tests as the report, feature 004).
 */
export function finding(cells: readonly Cell[]): Finding | null {
	const present = cells.filter((c): c is Cell & { box: Box } => c.box !== null);
	if (present.length < 2) return null;
	const fastest = present.reduce((a, b) =>
		b.box.median < a.box.median ? b : a,
	);
	const rest = present.filter((c) => c !== fastest);
	const adjusted = holm(
		rest.map((c) => mannWhitneyU(c.values, fastest.values).p),
	);
	return {
		network: fastest.network,
		fastest,
		kruskalP: kruskalWallis(present.map((c) => c.values)).p,
		others: rest
			.map((cell, i) => ({
				cell,
				ratio:
					fastest.box.median === 0
						? Number.POSITIVE_INFINITY
						: cell.box.median / fastest.box.median,
				pHolm: adjusted[i] as number,
				...cliffsDelta(cell.values, fastest.values),
			}))
			.sort((a, b) => a.cell.box.median - b.cell.box.median),
	};
}
