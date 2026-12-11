import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
	type BuildStats,
	BuildStatsSchema,
	HostEnvironmentSchema,
	PAGES,
	STRATEGIES,
} from "@renderbench/core";
import {
	collectEnvironment,
	launchBrowser,
	measureBuild,
	type Urls,
} from "@renderbench/runner";

const kib = (bytes: number) => (bytes / 1024).toFixed(1);

/** `rbench build-stats` in the runner container (REQ-BLD-001…-005). Returns the exit code. */
export async function buildStats(urls: Urls): Promise<number> {
	const host = HostEnvironmentSchema.safeParse(
		JSON.parse(process.env.RB_ENVIRONMENT ?? "null"),
	);
	const modules = JSON.parse(process.env.RB_CLIENT_MODULES ?? "null") as Record<
		string,
		Record<string, string>
	> | null;
	if (!host.success || !modules) {
		console.error(
			"RB_ENVIRONMENT or RB_CLIENT_MODULES missing; run `pnpm bench build-stats`.",
		);
		return 1;
	}

	const browser = await launchBrowser();
	try {
		const { cpuCalibrationMs: _, ...environment } = await collectEnvironment(
			host.data,
			browser,
		);
		const routes: BuildStats["routes"] = [];
		for (const strategy of STRATEGIES) {
			for (const page of PAGES) {
				const ppr = strategy === "ppr";
				const url = `${ppr ? urls.ppr : urls.shop}/${strategy}${page === "product" ? "/products/1" : ""}`;
				const build = await measureBuild(browser, url);
				const ids = modules[ppr ? "test-shop-ppr" : "test-shop"] ?? {};
				const project: string[] = [];
				let framework = 0;
				for (const reference of build.clientReferences) {
					const [id = "", name = ""] = reference.split("#");
					const path = ids[id];
					// Unknown ids cannot be project code: every project client module is in the manifest.
					if (path && !path.includes("node_modules")) {
						project.push(
							`${path.replace("[project]/", "")}#${name || "default"}`,
						);
					} else {
						framework++;
					}
				}
				routes.push({
					strategy,
					page,
					url,
					jsFiles: build.jsFiles,
					jsTransferBytes: build.jsTransferBytes,
					jsDecodedBytes: build.jsDecodedBytes,
					projectClientComponents: project,
					frameworkClientComponents: framework,
				});
			}
		}
		// Every page renders the cart counter, so an empty list means the payload format changed (tasks: known shortcuts).
		const empty = routes.filter((r) => r.projectClientComponents.length === 0);
		if (empty.length > 0) {
			console.error(
				`no client components found for ${empty.map((r) => r.url).join(", ")}; has the RSC payload format changed?`,
			);
			return 1;
		}
		const stats = BuildStatsSchema.parse({
			schemaVersion: 1,
			createdAt: new Date().toISOString(),
			environment,
			routes,
		});
		const dir = resolve("results");
		mkdirSync(dir, { recursive: true });
		const stamp = stats.createdAt.replace(/\.\d+Z$/, "Z").replaceAll(":", "-");
		const file = join(dir, `${stamp}-build-stats.json`);
		writeFileSync(file, `${JSON.stringify(stats, null, "\t")}\n`, {
			flag: "wx",
		});

		console.log(
			"| Strategy | Page | JS files | Transferred KiB | Decoded KiB | Project client components |",
		);
		console.log("| --- | --- | --: | --: | --: | --- |");
		for (const r of routes) {
			const components = r.projectClientComponents
				.map((c) => c.split("/").pop())
				.join(", ");
			console.log(
				`| ${r.strategy} | ${r.page} | ${r.jsFiles} | ${kib(r.jsTransferBytes)} | ${kib(r.jsDecodedBytes)} | ${components} |`,
			);
		}
		console.log(`build stats written to ${file}`);
		return 0;
	} finally {
		await browser.close();
	}
}
