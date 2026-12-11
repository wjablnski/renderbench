import type { Browser } from "playwright";
import { load } from "./measure.ts";

export type PageBuild = {
	jsFiles: number;
	jsTransferBytes: number;
	jsDecodedBytes: number;
	/** Client references in the page's RSC payload, as `<module id>#<export>`. */
	clientReferences: string[];
};

/** Parses client references (`<row>:I[id, chunks, export, ...]`) out of RSC payload text. */
export function clientReferences(payload: string): string[] {
	const refs = new Set<string>();
	for (const match of payload.matchAll(/(?:^|\n)[0-9a-f]+:I(\[[^\n]*)/g)) {
		try {
			const [id, , name] = JSON.parse(match[1] as string) as [
				unknown,
				unknown,
				unknown,
			];
			refs.add(`${id}#${typeof name === "string" ? name : ""}`);
		} catch {
			// A row split across two pushes is still parsed when the joined payload is passed; anything else is not a reference.
		}
	}
	return [...refs].sort();
}

/** The RSC payload Next.js inlines in a server-rendered HTML document (`self.__next_f.push([1, "…"])` scripts). */
export function inlinePayload(html: string): string {
	return [
		...html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g),
	]
		.map((match) => JSON.parse(match[1] as string) as string)
		.join("");
}

/** JS downloaded during a cold, unthrottled load until content-ready, and the page's client references (feature 005). */
export async function measureBuild(
	browser: Browser,
	url: string,
): Promise<PageBuild> {
	const context = await browser.newContext({
		viewport: { width: 1280, height: 800 },
		deviceScaleFactor: 1,
	});
	try {
		const page = await context.newPage();
		await load(page, url);
		const scripts = await page.evaluate(() =>
			performance
				.getEntriesByType("resource")
				.filter(
					(e): e is PerformanceResourceTiming =>
						e instanceof PerformanceResourceTiming &&
						(e.initiatorType === "script" ||
							new URL(e.name).pathname.endsWith(".js")),
				)
				.map((e) => ({
					transfer: e.encodedBodySize,
					decoded: e.decodedBodySize,
				})),
		);
		// Next.js empties self.__next_f after hydration, so the payload is read from the HTML document itself.
		const html = await (await context.request.get(url)).text();
		return {
			jsFiles: scripts.length,
			jsTransferBytes: scripts.reduce((sum, s) => sum + s.transfer, 0),
			jsDecodedBytes: scripts.reduce((sum, s) => sum + s.decoded, 0),
			clientReferences: clientReferences(inlinePayload(html)),
		};
	} finally {
		await context.close();
	}
}
