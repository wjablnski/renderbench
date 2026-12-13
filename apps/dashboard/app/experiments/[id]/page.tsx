import Link from "next/link";
import { notFound } from "next/navigation";
import {
	BoxPanel,
	Heatmap,
	MilestonePanel,
	PhaseLegend,
} from "../../../components/charts.tsx";
import { Findings, MetricExplainer } from "../../../components/Explain.tsx";
import { Filters, options } from "../../../components/Filters.tsx";
import { formatDate, formatMetric } from "../../../lib/format.ts";
import { getExperiment, getSamples } from "../../../lib/queries.ts";
import {
	conditionGrid,
	METRIC_LABELS,
	METRICS,
	type Metric,
	parseFilters,
} from "../../../lib/view.ts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Experiment" };

const gib = (bytes: number) => `${(bytes / 1024 ** 3).toFixed(1)} GiB`;

export default async function ExperimentPage({
	params,
	searchParams,
}: PageProps<"/experiments/[id]">) {
	const { id } = await params;
	const experiment = await getExperiment(id);
	if (!experiment) notFound();
	const { config, environment: env } = experiment;
	const filters = parseFilters(config, await searchParams);
	const samples = await getSamples(id, filters.page);
	const grid = conditionGrid(config, samples, filters);
	const gridOf = (m: Metric) =>
		conditionGrid(config, samples, { ...filters, metric: m });
	const [ttfb, fcp, lcp, tbt] = (["ttfb", "fcp", "lcp", "tbt"] as const).map(
		gridOf,
	);
	// Medians per metric, made monotone (a later milestone never precedes an earlier one).
	const milestones = config.networkProfiles.map((network, column) => ({
		network,
		rows: config.strategies.flatMap((strategy, row) => {
			const at = (g: typeof grid | undefined) => g?.[row]?.[column]?.box;
			const [t, f, l] = [at(ttfb), at(fcp), at(lcp)];
			if (!t || !f || !l) return [];
			const first = Math.max(t.median, f.median);
			return [
				{
					strategy,
					ttfb: t.median,
					fcp: first,
					lcp: Math.max(first, l.median),
					tbt: at(tbt)?.median ?? null,
					n: l.n,
				},
			];
		}),
	}));
	const { metric } = filters;
	const fmt = (v: number) => formatMetric(metric, v);

	return (
		<>
			<p>
				<Link href="/">← All experiments</Link>
			</p>
			<h1>{experiment.name}</h1>
			<p className="lead">
				Started {formatDate(experiment.startedAt)}, finished{" "}
				{formatDate(experiment.finishedAt)}. {config.repetitions} repetitions
				per combination after {config.warmupRounds} warm-up round
				{config.warmupRounds === 1 ? "" : "s"}, seed {experiment.seed}.
			</p>
			<p className="downloads">
				Download the data:{" "}
				<a href={`/experiments/${experiment.id}/result.json`} download>
					result file (JSON)
				</a>{" "}
				·{" "}
				<a href={`/experiments/${experiment.id}/measurements.csv`} download>
					measurements (CSV)
				</a>
				. The JSON is the same result file the runner wrote:{" "}
				<code>rbench report</code> reproduces every number on this page from it.
			</p>
			{env.dirty && (
				<p className="notice" role="note">
					⚠ Measured from a working tree with uncommitted changes: the commit
					below does not fully describe the code.
				</p>
			)}
			{experiment.interruptions.length > 0 && (
				<p className="notice" role="note">
					⚠ Interrupted and resumed {experiment.interruptions.length} time(s);
					the environment was checked to match on resume.
				</p>
			)}

			<section className="card" aria-labelledby="env">
				<h2 id="env">Environment</h2>
				<dl className="meta">
					<div>
						<dt>Commit</dt>
						<dd>
							<code>{env.commit.slice(0, 10)}</code>
						</dd>
					</div>
					<div>
						<dt>Host CPU</dt>
						<dd>
							{env.host.cpuModel} ({env.host.logicalCores} threads)
						</dd>
					</div>
					<div>
						<dt>Docker</dt>
						<dd>
							{env.docker.version}, {env.docker.cpus} CPUs,{" "}
							{gib(env.docker.memoryBytes)}
						</dd>
					</div>
					<div>
						<dt>CPU calibration</dt>
						<dd>{env.cpuCalibrationMs.toFixed(1)} ms</dd>
					</div>
					<div>
						<dt>Chromium / Playwright</dt>
						<dd>
							{env.versions.chromium} / {env.versions.playwright}
						</dd>
					</div>
					<div>
						<dt>Next.js / React / Node</dt>
						<dd>
							{env.versions.next} / {env.versions.react} / {env.versions.node}
						</dd>
					</div>
				</dl>
			</section>

			<section className="card" aria-labelledby="condition">
				<h2 id="condition">Condition</h2>
				<p className="muted">
					Strategies are compared within one condition. Network profiles are
					shown side by side below.
				</p>
				<Filters
					fields={[
						{
							name: "page",
							label: "Page",
							value: filters.page,
							options: options(config.pages),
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
						{
							name: "cpu",
							label: "CPU slowdown",
							value: String(filters.cpu),
							options: options(config.cpuSlowdowns),
						},
						{
							name: "latency",
							label: "API latency (ms)",
							value: String(filters.latency),
							options: options(config.latenciesMs),
						},
						{
							name: "cache",
							label: "Cache",
							value: filters.cache,
							options: options(config.cacheModes),
						},
					]}
				/>
			</section>

			<section className="card" aria-labelledby="summary">
				<h2 id="summary">What the data shows</h2>
				<MetricExplainer metric={metric} />
				<Findings
					grid={grid}
					networks={config.networkProfiles}
					metric={metric}
				/>
			</section>

			<section className="card" aria-labelledby="heatmap">
				<h2 id="heatmap">
					{`Median ${metric.toUpperCase()} by strategy and network`}
				</h2>
				<p className="muted">
					Lower is better. The number is the median of all repetitions. Colour
					compares each strategy with the fastest one under the same network.
					The badge rates the 75th percentile against the web.dev thresholds,
					the way PageSpeed Insights rates field data.
				</p>
				<Heatmap
					grid={grid}
					networks={config.networkProfiles}
					metric={metric}
				/>
			</section>

			<section className="card" aria-labelledby="milestones">
				<h2 id="milestones">Loading milestones</h2>
				<p className="muted">
					When each strategy reaches the three milestones of a page load, as
					filmstrip and waterfall tools show it: the server's first byte (TTFB),
					the first paint (FCP) and the main content (LCP). Long first segments
					mean server work; a gap between FCP and LCP means a shell or skeleton
					was shown first. TBT is added where the main thread was blocked.
					Medians; each panel has its own scale.
				</p>
				<PhaseLegend />
				<div className="panels">
					{milestones.map(({ network, rows }) => (
						<MilestonePanel key={network} network={network} rows={rows} />
					))}
				</div>
			</section>

			<section className="card" aria-labelledby="distributions">
				<h2 id="distributions">Distributions</h2>
				<p className="muted">
					How much the repetitions vary. Box: middle 50 % of the values, line
					inside: median, whiskers: furthest values within 1.5 IQR, dots:
					outliers. Dashed lines mark the web.dev limits for Good and Poor. Each
					panel has its own scale.
				</p>
				<div className="panels">
					{config.networkProfiles.map((network, column) => (
						<BoxPanel
							key={network}
							network={network}
							metric={metric}
							cells={grid
								.map((row) => row[column])
								.filter((c) => c !== undefined)}
						/>
					))}
				</div>
				<details>
					<summary>Table view</summary>
					<div className="scroll">
						<table>
							<thead>
								<tr>
									<th scope="col">Strategy</th>
									<th scope="col">Network</th>
									<th scope="col" className="num">
										n
									</th>
									<th scope="col" className="num">
										Failed
									</th>
									<th scope="col" className="num">
										Q1
									</th>
									<th scope="col" className="num">
										Median
									</th>
									<th scope="col" className="num">
										Q3
									</th>
									<th scope="col" className="num">
										Whiskers
									</th>
									<th scope="col" className="num">
										Outliers
									</th>
								</tr>
							</thead>
							<tbody>
								{grid.flat().map((c) => (
									<tr key={`${c.strategy}-${c.network}`}>
										<td>{c.strategy}</td>
										<td>{c.network}</td>
										<td className="num">{c.box?.n ?? 0}</td>
										<td className="num">{c.failed}</td>
										<td className="num">{c.box ? fmt(c.box.q1) : "—"}</td>
										<td className="num">{c.box ? fmt(c.box.median) : "—"}</td>
										<td className="num">{c.box ? fmt(c.box.q3) : "—"}</td>
										<td className="num">
											{c.box ? `${fmt(c.box.low)} – ${fmt(c.box.high)}` : "—"}
										</td>
										<td className="num">{c.box?.outliers.length ?? 0}</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</details>
			</section>
		</>
	);
}
