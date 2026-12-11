import { mulberry32 } from "./random.ts";

// Non-parametric statistics for skewed web-performance data (constitution §3). Checked against SciPy in stats.test.ts.

const ascending = (xs: readonly number[]) => [...xs].sort((a, b) => a - b);

/** Quantile of sorted data with linear interpolation (R type 7, NumPy's default). */
export function quantileSorted(sorted: readonly number[], q: number): number {
	if (sorted.length === 0) throw new Error("quantile of an empty sample");
	const h = (sorted.length - 1) * q;
	const lo = Math.floor(h);
	const low = sorted[lo] as number;
	const high = sorted[Math.ceil(h)] as number;
	return low + (h - lo) * (high - low);
}

export const quantile = (xs: readonly number[], q: number) =>
	quantileSorted(ascending(xs), q);
export const median = (xs: readonly number[]) => quantile(xs, 0.5);

/** Percentile-bootstrap confidence interval of the median, seeded so it is reproducible (NFR-REP-002). */
export function bootstrapMedianCi(
	xs: readonly number[],
	seed: number,
	resamples = 10_000,
	level = 0.95,
): [number, number] {
	const random = mulberry32(seed);
	const n = xs.length;
	const medians = new Float64Array(resamples);
	const sample = new Float64Array(n);
	for (let r = 0; r < resamples; r++) {
		for (let i = 0; i < n; i++)
			sample[i] = xs[Math.floor(random() * n)] as number;
		sample.sort();
		medians[r] = quantileSorted(sample as unknown as number[], 0.5);
	}
	medians.sort();
	const sorted = medians as unknown as number[];
	const tail = (1 - level) / 2;
	return [quantileSorted(sorted, tail), quantileSorted(sorted, 1 - tail)];
}

export type Summary = {
	n: number;
	median: number;
	p75: number;
	iqr: number;
	ci: [number, number];
};

export function summarize(xs: readonly number[], seed: number): Summary {
	const sorted = ascending(xs);
	return {
		n: sorted.length,
		median: quantileSorted(sorted, 0.5),
		p75: quantileSorted(sorted, 0.75),
		iqr: quantileSorted(sorted, 0.75) - quantileSorted(sorted, 0.25),
		ci: bootstrapMedianCi(sorted, seed),
	};
}

/** Average ranks (1-based, ties share their mean rank) and Σ(t³ − t) over tie groups. */
function rank(values: readonly number[]): { ranks: number[]; tieTerm: number } {
	const order = values
		.map((v, i) => [v, i] as const)
		.sort((a, b) => a[0] - b[0]);
	const ranks = new Array<number>(values.length);
	let tieTerm = 0;
	for (let start = 0; start < order.length; ) {
		let end = start;
		while (end + 1 < order.length && order[end + 1]?.[0] === order[start]?.[0])
			end++;
		const shared = (start + end) / 2 + 1;
		for (let k = start; k <= end; k++)
			ranks[(order[k] as readonly [number, number])[1]] = shared;
		const t = end - start + 1;
		tieTerm += t ** 3 - t;
		start = end + 1;
	}
	return { ranks, tieTerm };
}

/** Kruskal–Wallis H with tie correction; p from χ²(k − 1), as scipy.stats.kruskal. NaN when all values are equal. */
export function kruskalWallis(groups: readonly (readonly number[])[]): {
	h: number;
	df: number;
	p: number;
} {
	const all = groups.flat();
	const n = all.length;
	const { ranks, tieTerm } = rank(all);
	let offset = 0;
	let sum = 0;
	for (const group of groups) {
		let r = 0;
		for (let i = 0; i < group.length; i++) r += ranks[offset + i] as number;
		sum += (r * r) / group.length;
		offset += group.length;
	}
	const correction = 1 - tieTerm / (n ** 3 - n);
	const h = ((12 / (n * (n + 1))) * sum - 3 * (n + 1)) / correction;
	const df = groups.length - 1;
	return { h, df, p: correction === 0 ? Number.NaN : chi2Sf(h, df) };
}

/**
 * Two-sided Mann–Whitney U, normal approximation with tie and continuity correction, as
 * scipy.stats.mannwhitneyu(x, y, method="asymptotic"). `u` is the statistic for x.
 */
export function mannWhitneyU(
	x: readonly number[],
	y: readonly number[],
): { u: number; p: number } {
	const n1 = x.length;
	const n2 = y.length;
	const n = n1 + n2;
	const { ranks, tieTerm } = rank([...x, ...y]);
	let r1 = 0;
	for (let i = 0; i < n1; i++) r1 += ranks[i] as number;
	const u1 = r1 - (n1 * (n1 + 1)) / 2;
	const u = Math.max(u1, n1 * n2 - u1);
	const mean = (n1 * n2) / 2;
	const sd = Math.sqrt(((n1 * n2) / 12) * (n + 1 - tieTerm / (n * (n - 1))));
	if (sd === 0) return { u: u1, p: Number.NaN };
	const z = (u - mean - 0.5) / sd;
	return { u: u1, p: Math.min(1, Math.max(0, 2 * normalSf(z))) };
}

/** Holm step-down adjustment; NaN p-values stay NaN and do not count towards m. */
export function holm(ps: readonly number[]): number[] {
	const finite = ps
		.map((p, i) => [p, i] as const)
		.filter(([p]) => !Number.isNaN(p))
		.sort((a, b) => a[0] - b[0]);
	const adjusted = ps.map(() => Number.NaN);
	let running = 0;
	finite.forEach(([p, i], k) => {
		running = Math.max(running, Math.min(1, (finite.length - k) * p));
		adjusted[i] = running;
	});
	return adjusted;
}

export type Magnitude = "negligible" | "small" | "medium" | "large";

/** Cliff's delta = P(x > y) − P(x < y), with Romano et al. (2006) magnitude thresholds. */
export function cliffsDelta(
	x: readonly number[],
	y: readonly number[],
): { delta: number; magnitude: Magnitude } {
	let greater = 0;
	let less = 0;
	for (const a of x) {
		for (const b of y) {
			if (a > b) greater++;
			else if (a < b) less++;
		}
	}
	const delta = (greater - less) / (x.length * y.length);
	const size = Math.abs(delta);
	const magnitude: Magnitude =
		size < 0.147
			? "negligible"
			: size < 0.33
				? "small"
				: size < 0.474
					? "medium"
					: "large";
	return { delta, magnitude };
}

/** Complementary error function (Numerical Recipes, relative error < 1.2e-7). */
function erfc(x: number): number {
	const z = Math.abs(x);
	const t = 1 / (1 + 0.5 * z);
	const r =
		t *
		Math.exp(
			-z * z -
				1.26551223 +
				t *
					(1.00002368 +
						t *
							(0.37409196 +
								t *
									(0.09678418 +
										t *
											(-0.18628806 +
												t *
													(0.27886807 +
														t *
															(-1.13520398 +
																t *
																	(1.48851587 +
																		t * (-0.82215223 + t * 0.17087277)))))))),
		);
	return x >= 0 ? r : 2 - r;
}

/** P(Z > z) for a standard normal Z. */
export const normalSf = (z: number) => 0.5 * erfc(z / Math.SQRT2);

const LANCZOS = [
	0.99999999999980993, 676.5203681218851, -1259.1392167224028,
	771.32342877765313, -176.61502916214059, 12.507343278686905,
	-0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
];

function lnGamma(z: number): number {
	if (z < 0.5)
		return Math.log(Math.PI / Math.sin(Math.PI * z)) - lnGamma(1 - z);
	const w = z - 1;
	let x = LANCZOS[0] as number;
	for (let i = 1; i < LANCZOS.length; i++)
		x += (LANCZOS[i] as number) / (w + i);
	const t = w + 7.5;
	return (
		0.5 * Math.log(2 * Math.PI) + (w + 0.5) * Math.log(t) - t + Math.log(x)
	);
}

/** Regularized upper incomplete gamma Q(a, x) (series below a + 1, continued fraction above). */
function gammaQ(a: number, x: number): number {
	if (x <= 0) return 1;
	const front = Math.exp(-x + a * Math.log(x) - lnGamma(a));
	if (x < a + 1) {
		let term = 1 / a;
		let sum = term;
		for (let n = 1; n < 1000 && Math.abs(term) > Math.abs(sum) * 1e-16; n++) {
			term *= x / (a + n);
			sum += term;
		}
		return 1 - sum * front;
	}
	const tiny = 1e-300;
	let b = x + 1 - a;
	let c = 1 / tiny;
	let d = 1 / b;
	let h = d;
	for (let i = 1; i < 1000; i++) {
		const an = -i * (i - a);
		b += 2;
		d = an * d + b;
		if (Math.abs(d) < tiny) d = tiny;
		c = b + an / c;
		if (Math.abs(c) < tiny) c = tiny;
		d = 1 / d;
		const step = d * c;
		h *= step;
		if (Math.abs(step - 1) < 1e-16) break;
	}
	return front * h;
}

/** P(X > x) for X ~ χ²(df). */
export const chi2Sf = (x: number, df: number) => gammaQ(df / 2, x / 2);
