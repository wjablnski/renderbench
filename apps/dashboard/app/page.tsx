import Link from "next/link";
import { formatDate } from "../lib/format.ts";
import { listExperiments } from "../lib/queries.ts";

// The data lives in the database; the build has none (design.md § Pages).
export const dynamic = "force-dynamic";

export default async function Experiments() {
	const experiments = await listExperiments();
	return (
		<>
			<h1>Experiments</h1>
			<p className="lead">
				Six Next.js rendering strategies (SSR, SSG, ISR, CSR, RSC streaming,
				PPR) measured on the same shop under controlled network, CPU and API
				latency. Each experiment is one measurement series; open it for the
				heatmap and distributions.
			</p>
			<ul className="intro">
				<li>
					<b>Open an experiment</b> for a plain-language summary of which
					strategy loads fastest under each network, ratings against the Core
					Web Vitals thresholds, loading milestones and the full distributions.
				</li>
				<li>
					<b>Compare</b> two experiments, for example before and after a change,
					with a significance test for every combination.
				</li>
				<li>
					<b>Build</b> shows what each strategy ships: JavaScript per route and
					which routes are static or dynamic.
				</li>
				<li>
					<Link href="/methodology">Methodology</Link> explains how a
					measurement works, the statistics and the known limitations.
				</li>
			</ul>
			{experiments.length === 0 ? (
				<div className="card">
					<h2>No experiments yet</h2>
					<p className="muted">
						Run one with <code>pnpm experiment experiments/smoke.ts</code>: it
						measures, writes the report and uploads the result here.
					</p>
				</div>
			) : (
				<div className="card scroll">
					<table>
						<caption className="sr-only">
							Uploaded experiments, newest first
						</caption>
						<thead>
							<tr>
								<th scope="col">Name</th>
								<th scope="col">Started</th>
								<th scope="col" className="num">
									Combinations
								</th>
								<th scope="col" className="num">
									Measurements
								</th>
								<th scope="col" className="num">
									Failed
								</th>
							</tr>
						</thead>
						<tbody>
							{experiments.map((e) => (
								<tr key={e.id}>
									<td>
										<Link href={`/experiments/${e.id}`}>{e.name}</Link>
										{e.dirty && (
											<span
												className="badge"
												title="Measured from a working tree with uncommitted changes"
											>
												dirty tree
											</span>
										)}
										{e.interruptions > 0 && (
											<span
												className="badge"
												title="The run was interrupted and resumed"
											>
												resumed ×{e.interruptions}
											</span>
										)}
									</td>
									<td>{formatDate(e.startedAt)}</td>
									<td className="num">{e.combinations}</td>
									<td className="num">{e.measurements}</td>
									<td className="num">{e.failed}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}
		</>
	);
}
