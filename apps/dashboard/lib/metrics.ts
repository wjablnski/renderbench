import type { Metric } from "./view.ts";

export type Rating = "good" | "needs-improvement" | "poor";

export type MetricInfo = {
	short: string;
	name: string;
	/** What the metric measures, in one sentence. */
	measures: string;
	/** What it tells about rendering strategies. */
	strategies: string;
	/** Upper bounds of "good" and "needs improvement"; above the second is "poor". */
	thresholds: readonly [number, number];
	thresholdSource: string;
};

// Thresholds: Core Web Vitals and their supporting metrics as published by web.dev (assessed at the 75th
// percentile); TBT uses the Lighthouse lab bands. Rendering notes follow web.dev "Rendering on the Web".
export const METRIC_INFO: Record<Metric, MetricInfo> = {
	lcp: {
		short: "LCP",
		name: "Largest Contentful Paint",
		measures:
			"When the largest image or text block in the viewport is painted: the moment the main content looks loaded.",
		strategies:
			"Prerendered HTML (SSG, ISR, PPR shell) can paint the main content from the first response; CSR has to download and run JavaScript and fetch data first, so its LCP grows fastest on slow networks and CPUs.",
		thresholds: [2500, 4000],
		thresholdSource: "Core Web Vital (web.dev)",
	},
	fcp: {
		short: "FCP",
		name: "First Contentful Paint",
		measures:
			"When the first text or image is painted: the first sign that the page is loading.",
		strategies:
			"Streaming (RSC, PPR) and CSR can paint a shell or skeleton early, so FCP can be much lower than LCP; for SSR, FCP waits for the whole server render.",
		thresholds: [1800, 3000],
		thresholdSource: "web.dev",
	},
	ttfb: {
		short: "TTFB",
		name: "Time to First Byte",
		measures:
			"From the start of navigation until the first byte of the HTML response arrives.",
		strategies:
			"Shows server work: static output (SSG, ISR) is served from cache, SSR waits for its data before sending anything, streaming sends the shell first. Under throttled network profiles the emulated latency hides part of the server time (see methodology D7).",
		thresholds: [800, 1800],
		thresholdSource: "web.dev",
	},
	cls: {
		short: "CLS",
		name: "Cumulative Layout Shift",
		measures:
			"How much visible content moves unexpectedly while the page loads (unitless score).",
		strategies:
			"Rises when content replaces a placeholder of a different size, e.g. a skeleton swapped for streamed or client-fetched data.",
		thresholds: [0.1, 0.25],
		thresholdSource: "Core Web Vital (web.dev)",
	},
	inp: {
		short: "INP",
		name: "Interaction to Next Paint",
		measures:
			"Delay from the scripted “Add to cart” click until the next frame is painted (product page only).",
		strategies:
			"Depends on how busy the main thread is and how much React has to re-render; measured after the page is idle, so it compares interactions with a hydrated page.",
		thresholds: [200, 500],
		thresholdSource: "Core Web Vital (web.dev)",
	},
	tbt: {
		short: "TBT",
		name: "Total Blocking Time",
		measures:
			"Sum of the parts of long main-thread tasks beyond 50 ms between first paint and idle: time the page could not respond to input.",
		strategies:
			"Captures the cost of client JavaScript: hydration and client rendering. CSR and heavy hydration raise it; it usually appears only with CPU throttling.",
		thresholds: [200, 600],
		thresholdSource: "Lighthouse lab bands",
	},
};

export function rating(metric: Metric, value: number): Rating {
	const [good, poor] = METRIC_INFO[metric].thresholds;
	return value <= good ? "good" : value <= poor ? "needs-improvement" : "poor";
}

export const RATING_LABEL: Record<Rating, string> = {
	good: "Good",
	"needs-improvement": "Needs improvement",
	poor: "Poor",
};
