import { PAGES } from "@renderbench/core";
import { Bars } from "../../components/charts.tsx";
import { formatDate, formatKiB } from "../../lib/format.ts";
import { latestBuildStats } from "../../lib/queries.ts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Build analysis" };

export default async function Build() {
	const stats = await latestBuildStats();
	if (!stats) {
		return (
			<>
				<h1>Build analysis</h1>
				<div className="card">
					<h2>No build statistics yet</h2>
					<p className="muted">
						Measure them with <code>pnpm bench build-stats</code>, then upload
						with <code>pnpm upload results/&lt;stamp&gt;-build-stats.json</code>
						.
					</p>
				</div>
			</>
		);
	}
	const { routes, environment: env } = stats;
	return (
		<>
			<h1>Build analysis</h1>
			<p className="lead">
				JavaScript each strategy ships to the browser and the project components
				that hydrate on the client. Measured {formatDate(stats.createdAt)} at
				commit <code>{env.commit.slice(0, 10)}</code> with Next.js{" "}
				{env.versions.next}.
			</p>
			{PAGES.map((page) => {
				const own = routes.filter((r) => r.page === page);
				if (own.length === 0) return null;
				return (
					<section key={page} className="card" aria-labelledby={`js-${page}`}>
						<h2 id={`js-${page}`}>JavaScript transferred — {page} page</h2>
						<p className="muted">
							Compressed bytes of all JS files loaded on first visit.
						</p>
						<Bars
							label={`JavaScript transferred per strategy on the ${page} page: ${own
								.map((r) => `${r.strategy} ${formatKiB(r.jsTransferBytes)}`)
								.join(", ")}.`}
							bars={own.map((r) => ({
								label: r.strategy,
								value: r.jsTransferBytes,
								title: `${r.strategy} (${r.url}): ${formatKiB(r.jsTransferBytes)} transferred, ${formatKiB(r.jsDecodedBytes)} decoded, ${r.jsFiles} files`,
							}))}
						/>
					</section>
				);
			})}
			<section className="card" aria-labelledby="routes">
				<h2 id="routes">Routes and client components</h2>
				<div className="scroll">
					<table>
						<thead>
							<tr>
								<th scope="col">Route</th>
								<th scope="col" className="num">
									JS files
								</th>
								<th scope="col" className="num">
									Transferred
								</th>
								<th scope="col" className="num">
									Decoded
								</th>
								<th scope="col">Project client components</th>
								<th scope="col" className="num">
									Framework
								</th>
							</tr>
						</thead>
						<tbody>
							{routes.map((r) => (
								<tr key={r.url}>
									<td>
										<code>{r.url}</code>
									</td>
									<td className="num">{r.jsFiles}</td>
									<td className="num">{formatKiB(r.jsTransferBytes)}</td>
									<td className="num">{formatKiB(r.jsDecodedBytes)}</td>
									<td>
										{r.projectClientComponents.length === 0
											? "—"
											: r.projectClientComponents.map((c) => (
													<div key={c}>
														<code>{c}</code>
													</div>
												))}
									</td>
									<td className="num">{r.frameworkClientComponents}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</section>
		</>
	);
}
