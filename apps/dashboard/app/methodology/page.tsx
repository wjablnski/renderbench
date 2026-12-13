import type { Metadata } from "next";
import Link from "next/link";
import { formatMetric } from "../../lib/format.ts";
import { METRIC_INFO } from "../../lib/metrics.ts";
import { METRICS } from "../../lib/view.ts";

export const metadata: Metadata = { title: "Methodology" };

// Static: describes how the numbers on the other pages were produced (feature 012).
export default function Methodology() {
	return (
		<>
			<h1>Methodology</h1>
			<p className="lead">
				How every number on this dashboard was measured and tested. The same
				protocol runs for every experiment; only its dimensions (strategies,
				pages, conditions, repetitions) change.
			</p>

			<section className="card" aria-labelledby="object">
				<h2 id="object">What is measured</h2>
				<p>
					One test shop, built six times with the same components and data, each
					build using a different Next.js rendering strategy: <b>CSR</b>{" "}
					(client-side rendering), <b>SSR</b> (server-side rendering per
					request), <b>SSG</b> (static generation at build time), <b>ISR</b>{" "}
					(static with background revalidation), <b>RSC streaming</b> (React
					Server Components streamed with Suspense) and <b>PPR</b> (partial
					prerendering: a static shell with streamed dynamic holes). Two pages
					are measured: a product list and a product detail page. Product data
					comes from a mock API whose response delay is a controlled variable.
				</p>
			</section>

			<section className="card" aria-labelledby="conditions">
				<h2 id="conditions">Conditions</h2>
				<dl className="meta">
					<div>
						<dt>Network</dt>
						<dd>
							none, Fast 4G (9 Mbit/s, 165 ms) or Slow 3G (0.4 Mbit/s, 2000 ms):
							Chrome DevTools presets applied over CDP
						</dd>
					</div>
					<div>
						<dt>CPU</dt>
						<dd>1× or 4× slowdown (CDP CPU throttling)</dd>
					</div>
					<div>
						<dt>API latency</dt>
						<dd>0 to 1000 ms added by the mock API to every data request</dd>
					</div>
					<div>
						<dt>Cache</dt>
						<dd>
							cold (empty browser cache) or warm (an unrecorded priming load
							first)
						</dd>
					</div>
				</dl>
				<p>
					Every service runs in Docker pinned to its own CPU cores (mock API,
					each shop build, the browser), so the servers do not compete with the
					browser for CPU. The thesis series crosses every dimension: 6
					strategies × 2 pages × 3 networks × 2 CPU × 4 latencies × 2 cache
					modes = 576 combinations, 30 measured repetitions each after 3 warm-up
					rounds. It is measured in six parts of a few hours each, split by
					network, CPU and cache mode; every part contains all six strategies,
					so strategies are always compared within one session.
				</p>
			</section>

			<section className="card" aria-labelledby="protocol">
				<h2 id="protocol">One measurement</h2>
				<ol className="steps">
					<li>
						A fresh Chromium browser context (no cookies, no cache except the
						warm-mode priming load) with the network and CPU throttling of the
						combination.
					</li>
					<li>
						Load the page and wait until its real content is on screen: the
						heading is there, no loading skeleton is left and the visible images
						have loaded. Arriving HTML alone does not count.
					</li>
					<li>
						Wait for the page to settle: the load event plus 500 ms without a
						long task. Total Blocking Time is counted from the first paint to
						that point, as Lighthouse does.
					</li>
					<li>
						On the product page, click “Add to cart” to record Interaction to
						Next Paint.
					</li>
					<li>
						Read every metric from the web-vitals library inside the page. A
						load that fails or times out is stored as a failed measurement with
						its error and counted, not retried.
					</li>
				</ol>
				<p>
					Warm-up rounds run first and are not recorded. After that, each round
					measures every combination once in an order shuffled with a seeded
					random generator, so slow drift of the machine (heat, background load)
					spreads over all strategies instead of hitting one. The seed is
					stored, so the order can be reproduced. An interrupted series can be
					resumed only if the commit, the Docker images and the versions are
					unchanged.
				</p>
			</section>

			<section className="card scroll" aria-labelledby="metrics">
				<h2 id="metrics">Metrics and ratings</h2>
				<table>
					<caption className="sr-only">
						Metrics with their rating thresholds
					</caption>
					<thead>
						<tr>
							<th scope="col">Metric</th>
							<th scope="col">What it measures</th>
							<th scope="col" className="num">
								Good up to
							</th>
							<th scope="col" className="num">
								Poor above
							</th>
							<th scope="col">Source</th>
						</tr>
					</thead>
					<tbody>
						{METRICS.map((m) => {
							const info = METRIC_INFO[m];
							return (
								<tr key={m}>
									<th scope="row">
										{info.short} <span className="muted">{info.name}</span>
									</th>
									<td>{info.measures}</td>
									<td className="num">{formatMetric(m, info.thresholds[0])}</td>
									<td className="num">{formatMetric(m, info.thresholds[1])}</td>
									<td>{info.thresholdSource}</td>
								</tr>
							);
						})}
					</tbody>
				</table>
				<p>
					As in the Chrome UX Report and PageSpeed Insights, a strategy is rated
					by its 75th percentile: three loads out of four are at least that
					fast.
				</p>
			</section>

			<section className="card" aria-labelledby="statistics">
				<h2 id="statistics">Statistics</h2>
				<ul className="steps">
					<li>
						<b>Median and quartiles</b> (type 7 quantiles), because load times
						are skewed: a few slow loads would pull a mean up.
					</li>
					<li>
						<b>95% confidence interval of the median</b> from a seeded
						percentile bootstrap with 10 000 resamples.
					</li>
					<li>
						<b>Kruskal–Wallis test</b> across all strategies in one condition:
						does any strategy differ at all? Non-parametric, so it does not
						assume normal distributions.
					</li>
					<li>
						<b>Mann–Whitney U tests</b> between pairs of strategies, with the
						Holm correction for multiple comparisons. A difference is called
						significant when the corrected p is below 0.05.
					</li>
					<li>
						<b>Cliff’s delta</b> as the effect size: how often a load of one
						strategy is faster than a load of the other, from −1 to 1, labelled
						negligible, small, medium or large. A significant difference can
						still be too small to matter.
					</li>
				</ul>
				<p>
					The statistics are checked against SciPy in the test suite. The same
					analysis runs in the <code>rbench report</code> command and on these
					pages.
				</p>
			</section>

			<section className="card" aria-labelledby="limitations">
				<h2 id="limitations">Limitations</h2>
				<ul className="steps">
					<li>
						<b>Throttled latency hides fast servers.</b> CDP network throttling
						delays each response to at least the emulated latency instead of
						adding it to the server time. Under Slow 3G (2000 ms), a server that
						answers in 1000 ms looks as fast as one that answers in 0 ms, so
						server-side differences show best with no network throttling.
						Packet-level throttling (<code>tc netem</code>) is the planned fix.
					</li>
					<li>
						<b>Lab data, one machine.</b> These are synthetic loads on a single
						host, not field data from real users; absolute values depend on the
						hardware (the CPU calibration of each experiment is shown on its
						page). Compare strategies within an experiment rather than across
						machines.
					</li>
					<li>
						<b>Sessions.</b> Comparisons across parts of a series (for example
						Fast 4G against Slow 3G) span different sessions, so slow drift of
						the machine between days adds to those differences; comparisons of
						strategies within a part do not have this problem.
					</li>
					<li>
						<b>One application.</b> The shop is small and typical, but a page
						with more JavaScript or slower data would move the numbers.
					</li>
					<li>
						<b>INP from one scripted click.</b> Real users interact many times;
						here INP is the latency of a single “Add to cart”.
					</li>
				</ul>
			</section>

			<p>
				<Link href="/">Back to the experiments</Link>
			</p>
		</>
	);
}
