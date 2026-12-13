import type { NetworkProfile } from "@renderbench/core";
import { formatMetric, formatP } from "../lib/format.ts";
import { METRIC_INFO } from "../lib/metrics.ts";
import { ALPHA, type Cell, finding, type Metric } from "../lib/view.ts";
import { RatingBadge } from "./charts.tsx";

/** What the selected metric measures, what it reveals about rendering strategies and where its limits are. */
export function MetricExplainer({ metric }: { metric: Metric }) {
	const info = METRIC_INFO[metric];
	const [good, poor] = info.thresholds;
	const f = (v: number) => formatMetric(metric, v);
	return (
		<div className="explainer">
			<p>
				<strong>
					{info.short} — {info.name}.
				</strong>{" "}
				{info.measures} Lower is better.
			</p>
			<p>
				<strong>Why it differs between strategies.</strong> {info.strategies}
			</p>
			<p className="muted">
				Limits ({info.thresholdSource}): Good ≤ {f(good)}, Needs improvement ≤{" "}
				{f(poor)}, Poor &gt; {f(poor)}.
			</p>
		</div>
	);
}

/** "< 0.001" or "= 0.042". */
const pText = (p: number) => {
	const text = formatP(p);
	return text.startsWith("<") ? text : `= ${text}`;
};

const lowerIsFaster = (metric: Metric) => metric !== "cls" && metric !== "tbt";

function howMuch(ratio: number, metric: Metric): string {
	const word = lowerIsFaster(metric) ? "slower" : "higher";
	if (!Number.isFinite(ratio)) return word;
	if (ratio < 1.005) return "about equal";
	return ratio < 2
		? `${Math.round((ratio - 1) * 100)} % ${word}`
		: `${ratio.toFixed(1)}× ${word}`;
}

/** One sentence group per network profile, generated from the same tests as the report (REQ-REP-003, -004). */
export function Findings({
	grid,
	networks,
	metric,
}: {
	grid: Cell[][];
	networks: readonly NetworkProfile[];
	metric: Metric;
}) {
	const f = (v: number) => formatMetric(metric, v);
	const items = networks.flatMap((_, column) => {
		const result = finding(
			grid.map((row) => row[column]).filter((c) => c !== undefined),
		);
		return result ? [result] : [];
	});
	if (items.length === 0)
		return <p className="muted">Not enough data for this condition.</p>;
	const minN = Math.min(
		...grid.flat().map((c) => c.box?.n ?? Number.POSITIVE_INFINITY),
	);
	return (
		<>
			<h3>Findings</h3>
			<ul className="findings">
				{items.map(({ network, fastest, kruskalP, others }) => {
					if (Number.isNaN(kruskalP)) {
						return (
							<li key={network}>
								<strong>{network}:</strong> every strategy measured the same
								value ({f(fastest.box.median)}){" "}
								<RatingBadge metric={metric} value={fastest.box.q3} />, so there
								is nothing to compare.
							</li>
						);
					}
					return (
						<li key={network}>
							<strong>{network}:</strong> {fastest.strategy} has the{" "}
							{lowerIsFaster(metric) ? "fastest" : "lowest"} median (
							{f(fastest.box.median)}){" "}
							<RatingBadge metric={metric} value={fastest.box.q3} />.{" "}
							{others.length > 0 && (
								<>
									Compared with it:{" "}
									{others
										.map(
											(o) =>
												`${o.cell.strategy} ${howMuch(o.ratio, metric)} (${f(o.cell.box.median)}; ${o.magnitude} effect; ${o.pHolm < ALPHA ? `significant, p ${pText(o.pHolm)}` : `n.s., p ${pText(o.pHolm)}`})`,
										)
										.join(", ")}
									.{" "}
								</>
							)}
							<span className="muted">
								{Number.isNaN(kruskalP)
									? "All values are equal."
									: kruskalP < ALPHA
										? `Strategies differ overall (Kruskal–Wallis p ${pText(kruskalP)}).`
										: `No overall difference between strategies (Kruskal–Wallis p = ${formatP(kruskalP)}).`}
							</span>
						</li>
					);
				})}
			</ul>
			<p className="muted">
				Tests: Mann–Whitney U of each strategy against the fastest,
				Holm-corrected per network profile; effect size: Cliff&apos;s delta.
				{minN < 10 &&
					` With only ${minN} repetitions per strategy the tests have little power: a missing difference is not evidence of equality.`}
			</p>
		</>
	);
}
