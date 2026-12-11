import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type { Combination } from "@renderbench/core";
import {
	type Browser,
	type BrowserContext,
	errors,
	type Page,
} from "playwright";
import { NETWORK_CONDITIONS } from "./profiles.ts";

export const MEASUREMENT_BUDGET_MS = 60_000;
const INP_WAIT_MS = 5_000;
// Polling runs on the page's main thread; an interval keeps its cost small and equal for all strategies.
const POLL_MS = 50;

export type Metrics = {
	lcp: number | null;
	cls: number | null;
	fcp: number | null;
	ttfb: number | null;
	inp: number | null;
};
export type Outcome = { metrics: Metrics } | { error: string };

declare global {
	interface Window {
		__rbMetrics: Partial<Record<keyof Metrics, number>>;
	}
}

const webVitalsDist = dirname(
	createRequire(import.meta.url).resolve("web-vitals"),
);
// Injected unchanged into every page, whatever the strategy (NFR-RUN-001). With `reportAllChanges` the last
// reported value equals the final one (web-vitals README), so no page-hide simulation is needed.
const INSTRUMENTATION = `${readFileSync(join(webVitalsDist, "web-vitals.iife.js"), "utf8")}
;(() => {
	const metrics = (window.__rbMetrics = {});
	const record = (metric) => { metrics[metric.name.toLowerCase()] = metric.value; };
	const options = { reportAllChanges: true };
	webVitals.onLCP(record, options);
	webVitals.onCLS(record, options);
	webVitals.onFCP(record, options);
	webVitals.onTTFB(record, options);
	webVitals.onINP(record, options);
})();`;

// The shop's ErrorState; scoped to <main> because Next.js's route announcer also has role="alert".
const ERROR_STATE = 'main [role="alert"]';

export function pagePath({ strategy, page }: Combination): string {
	return page === "list" ? `/${strategy}` : `/${strategy}/products/1`;
}

/**
 * Navigates and waits until the main content is shown (REQ-RUN-010): heading present, no skeleton left, every image
 * in the viewport loaded. Network idle is not used: Next.js link prefetches can stay pending long after the content.
 */
export async function load(page: Page, url: string): Promise<void> {
	const response = await page.goto(url);
	if (!response?.ok()) {
		throw new Error(`${url} returned ${response?.status() ?? "no response"}`);
	}
	await page.waitForFunction(
		(errorState) =>
			document.querySelector(errorState) !== null ||
			(document.querySelector("main h1") !== null &&
				document.querySelector("[data-skeleton]") === null &&
				[...document.querySelectorAll<HTMLImageElement>("main img")].every(
					(img) =>
						img.complete || img.getBoundingClientRect().top >= innerHeight,
				)),
		ERROR_STATE,
		{ polling: POLL_MS },
	);
	const failed = await page.evaluate(
		(errorState) => document.querySelector(errorState) !== null,
		ERROR_STATE,
	);
	if (failed) {
		throw new Error(`${url} shows an error state`);
	}
}

async function steps(
	context: BrowserContext,
	url: string,
	{ page: kind, networkProfile, cpuSlowdown, cacheMode }: Combination,
): Promise<Metrics> {
	context.setDefaultTimeout(MEASUREMENT_BUDGET_MS);
	await context.addInitScript(INSTRUMENTATION);

	if (cacheMode === "warm") {
		// Priming load, unthrottled and not recorded; the measured load reuses the context's cache (REQ-RUN-005).
		const priming = await context.newPage();
		await load(priming, url);
		await priming.close();
	}

	const page = await context.newPage();
	const cdp = await context.newCDPSession(page);
	await cdp.send("Network.enable");
	const conditions = NETWORK_CONDITIONS[networkProfile];
	if (conditions) {
		await cdp.send("Network.emulateNetworkConditions", {
			offline: false,
			...conditions,
		});
	}
	await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpuSlowdown });

	await load(page, url);

	if (kind === "product") {
		await page
			.getByRole("button", { name: "Add to cart", exact: true })
			.click();
		await page
			.waitForFunction(() => window.__rbMetrics.inp !== undefined, null, {
				polling: POLL_MS,
				timeout: INP_WAIT_MS,
			})
			.catch((error: unknown) => {
				// No INP entry is recorded as a missing metric (null), not a failed measurement.
				if (!(error instanceof errors.TimeoutError)) throw error;
			});
	}

	const reported = await page.evaluate(() => window.__rbMetrics);
	return {
		lcp: reported.lcp ?? null,
		cls: reported.cls ?? null,
		fcp: reported.fcp ?? null,
		ttfb: reported.ttfb ?? null,
		inp: reported.inp ?? null,
	};
}

/** One measurement in a fresh browser context (REQ-RUN-004…-011); failures are returned, never thrown. */
export async function measure(
	browser: Browser,
	url: string,
	combination: Combination,
): Promise<Outcome> {
	let context: BrowserContext | undefined;
	let timer: NodeJS.Timeout | undefined;
	const timeout = new Promise<never>((_, reject) => {
		timer = setTimeout(
			() =>
				reject(
					new Error(`measurement exceeded ${MEASUREMENT_BUDGET_MS / 1000} s`),
				),
			MEASUREMENT_BUDGET_MS,
		);
	});
	try {
		context = await browser.newContext({
			viewport: { width: 1280, height: 800 },
			deviceScaleFactor: 1,
		});
		return {
			metrics: await Promise.race([steps(context, url, combination), timeout]),
		};
	} catch (error) {
		return { error: error instanceof Error ? error.message : String(error) };
	} finally {
		clearTimeout(timer);
		// A context that cannot close belongs to a dead browser; the next round relaunches it.
		await context?.close().catch(() => {});
	}
}
