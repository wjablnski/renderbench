import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type { Environment, HostEnvironment } from "@renderbench/core";
import type { Browser } from "playwright";

const require = createRequire(import.meta.url);
const version = (packageJson: string): string =>
	(JSON.parse(readFileSync(packageJson, "utf8")) as { version: string })
		.version;

// The shops are built from the same frozen lockfile, so the workspace copy has their exact versions.
const shopRequire = createRequire(
	join(import.meta.dirname, "../../../apps/test-shop/package.json"),
);

/** Median time of a fixed JS workload in an unthrottled page (ADR-004); recorded, never used to adjust data. */
export async function cpuCalibrationMs(browser: Browser): Promise<number> {
	const page = await browser.newPage();
	try {
		const runs: number[] = [];
		for (let i = 0; i < 5; i++) {
			runs.push(
				await page.evaluate(() => {
					const start = performance.now();
					let x = 0;
					for (let n = 0; n < 20_000_000; n++) x = (x + n * n) % 1_000_003;
					if (x < 0) throw new Error("unreachable");
					return performance.now() - start;
				}),
			);
		}
		runs.sort((a, b) => a - b);
		return runs[2] as number;
	} finally {
		await page.close();
	}
}

/** Measuring tool versions; shared with URL mode (008), which has no shop versions to record. */
export const toolVersions = (browser: Browser) => ({
	node: process.versions.node,
	playwright: version(require.resolve("playwright/package.json")),
	chromium: browser.version(),
	webVitals: version(
		join(dirname(require.resolve("web-vitals")), "../package.json"),
	),
});

export async function collectEnvironment(
	host: HostEnvironment,
	browser: Browser,
): Promise<Environment> {
	return {
		...host,
		versions: {
			...toolVersions(browser),
			next: version(shopRequire.resolve("next/package.json")),
			react: version(shopRequire.resolve("react/package.json")),
		},
		cpuCalibrationMs: await cpuCalibrationMs(browser),
	};
}
