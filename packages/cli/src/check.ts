import { createHash } from "node:crypto";
import { STRATEGIES } from "@renderbench/core";
import {
	launchBrowser,
	load,
	measure,
	setLatency,
	type Urls,
} from "@renderbench/runner";

const PAGES = [
	{ name: "list page 1", path: (s: string) => `/${s}` },
	{ name: "list page 2", path: (s: string) => `/${s}/page/2` },
	{ name: "product 1", path: (s: string) => `/${s}/products/1` },
];
const SLOW_3G_LATENCY_MS = 2000;

/**
 * `rbench check` (REQ-CLI-002): all strategies show identical content (REQ-CI-011), and network throttling
 * really takes effect (ADR-007). Returns the exit code.
 */
export async function check(urls: Urls): Promise<number> {
	const problems: string[] = [];
	await setLatency(urls.api, 0);
	const browser = await launchBrowser();
	try {
		for (const { name, path } of PAGES) {
			let reference:
				| { strategy: string; text: string; image: string }
				| undefined;
			for (const strategy of STRATEGIES) {
				const base = strategy === "ppr" ? urls.ppr : urls.shop;
				const context = await browser.newContext({
					viewport: { width: 1280, height: 800 },
					deviceScaleFactor: 1,
				});
				try {
					const page = await context.newPage();
					await load(page, base + path(strategy));
					// Links differ by strategy prefix by design; compare what a visitor sees.
					// biome-ignore lint/performance/useDomNodeTextContent: rendered text is the point of this check
					const text = await page.locator("main").innerText();
					const image = createHash("sha256")
						.update(await page.screenshot())
						.digest("hex");
					reference ??= { strategy, text, image };
					if (text !== reference.text) {
						problems.push(
							`${name}: ${strategy} text differs from ${reference.strategy}`,
						);
					} else if (image !== reference.image) {
						problems.push(
							`${name}: ${strategy} screenshot differs from ${reference.strategy}`,
						);
					}
				} catch (error) {
					problems.push(`${name}: ${strategy} failed: ${error}`);
				} finally {
					await context.close();
				}
			}
			console.log(`checked ${name} for ${STRATEGIES.length} strategies`);
		}

		const outcome = await measure(browser, `${urls.shop}/ssg`, {
			strategy: "ssg",
			page: "list",
			networkProfile: "slow-3g",
			cpuSlowdown: 1,
			latencyMs: 0,
			cacheMode: "cold",
		});
		if ("error" in outcome) {
			problems.push(`throttling check failed: ${outcome.error}`);
		} else if ((outcome.metrics.ttfb ?? 0) < SLOW_3G_LATENCY_MS) {
			problems.push(
				`throttling not applied: slow-3g TTFB ${outcome.metrics.ttfb} ms < ${SLOW_3G_LATENCY_MS} ms`,
			);
		} else {
			console.log(
				`throttling applied: slow-3g TTFB ${Math.round(outcome.metrics.ttfb ?? 0)} ms`,
			);
		}
	} finally {
		await browser.close();
	}

	for (const problem of problems) console.error(`FAIL ${problem}`);
	console.log(
		problems.length === 0 ? "check passed" : `${problems.length} problem(s)`,
	);
	return problems.length === 0 ? 0 : 1;
}
