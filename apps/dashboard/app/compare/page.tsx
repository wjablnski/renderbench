import { Filters } from "../../components/Filters.tsx";
import {
	formatChange,
	formatDate,
	formatMetric,
	formatP,
} from "../../lib/format.ts";
import {
	getExperiment,
	getSamples,
	listExperiments,
} from "../../lib/queries.ts";
import {
	compareRows,
	METRIC_LABELS,
	METRICS,
	parseMetric,
} from "../../lib/view.ts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Compare experiments" };

const ALPHA = 0.05;

export default async function Compare({ searchParams }: PageProps<"/compare">) {
	const params = await searchParams;
	const experiments = await listExperiments();
	const metric = parseMetric(params);
	const valid = (v: unknown) =>
		typeof v === "string" && experiments.some((e) => e.id === v)
			? v
			: undefined;
	const idA = valid(params.a);
	const idB = valid(params.b);
	const [a, b] = await Promise.all([
		idA ? getExperiment(idA) : null,
		idB ? getExperiment(idB) : null,
	]);
	const result =
		a && b
			? compareRows(await getSamples(a.id), await getSamples(b.id), metric)
			: null;
	const choices = experiments.map((e) => ({
		value: e.id,
		label: `${e.name} — ${formatDate(e.startedAt)}`,
	}));
	const fmt = (v: number) => formatMetric(metric, v);

	return (
		<>
			<h1>Compare experiments</h1>
			<p className="lead">
				Every combination measured in both experiments, B against A: medians,
				relative change, two-sided Mann–Whitney U with Holm correction over all
				rows, and Cliff&apos;s delta.
			</p>
			{experiments.length < 2 ? (
				<div className="card">
					<h2>Not enough experiments</h2>
					<p className="muted">
						A comparison needs at least two uploaded experiments.
					</p>
				</div>
			) : (
				<section className="card" aria-label="Choose experiments">
					<Filters
						fields={[
							{
								name: "a",
								label: "Experiment A",
								value: idA ?? experiments[1]?.id ?? "",
								options: choices,
							},
							{
								name: "b",
								label: "Experiment B",
								value: idB ?? experiments[0]?.id ?? "",
								options: choices,
							},
							{
								name: "metric",
								label: "Metric",
								value: metric,
								options: METRICS.map((m) => ({
									value: m,
									label: METRIC_LABELS[m],
								})),
							},
						]}
					/>
				</section>
			)}
			{a && b && result && (
				<section className="card" aria-labelledby="result">
					<h2 id="result">
						{b.name} vs {a.name}: {metric.toUpperCase()}
					</h2>
					<p className="muted">
						{result.rows.length} combinations compared
						{result.skipped > 0 &&
							`, ${result.skipped} present in only one experiment (skipped)`}
						. Negative change and negative δ mean B is faster. Significant:
						Holm-adjusted p &lt; {ALPHA}.
					</p>
					{result.rows.length === 0 ? (
						<p>No combination was measured in both experiments.</p>
					) : (
						<div className="scroll">
							<table>
								<thead>
									<tr>
										<th scope="col">Strategy</th>
										<th scope="col">Page</th>
										<th scope="col">Network</th>
										<th scope="col" className="num">
											CPU
										</th>
										<th scope="col" className="num">
											Latency
										</th>
										<th scope="col">Cache</th>
										<th scope="col" className="num">
											Median A
										</th>
										<th scope="col" className="num">
											Median B
										</th>
										<th scope="col" className="num">
											Change
										</th>
										<th scope="col" className="num">
											p (Holm)
										</th>
										<th scope="col" className="num">
											Cliff&apos;s δ
										</th>
										<th scope="col">Verdict</th>
									</tr>
								</thead>
								<tbody>
									{result.rows.map((r) => (
										<tr
											key={`${r.strategy}|${r.page}|${r.networkProfile}|${r.cpuSlowdown}|${r.latencyMs}|${r.cacheMode}`}
										>
											<td>{r.strategy}</td>
											<td>{r.page}</td>
											<td>{r.networkProfile}</td>
											<td className="num">{r.cpuSlowdown}×</td>
											<td className="num">{r.latencyMs} ms</td>
											<td>{r.cacheMode}</td>
											<td className="num">
												{fmt(r.a.median)}{" "}
												<span className="muted">n={r.a.n}</span>
											</td>
											<td className="num">
												{fmt(r.b.median)}{" "}
												<span className="muted">n={r.b.n}</span>
											</td>
											<td className="num">{formatChange(r.change)}</td>
											<td className="num">{formatP(r.pHolm)}</td>
											<td className="num">
												{r.delta.toFixed(2)}{" "}
												<span className="muted">{r.magnitude}</span>
											</td>
											<td>
												{r.pHolm < ALPHA ? (
													<strong>
														{r.b.median < r.a.median
															? "▼ B faster"
															: "▲ B slower"}
													</strong>
												) : (
													"no significant difference"
												)}
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					)}
				</section>
			)}
		</>
	);
}
