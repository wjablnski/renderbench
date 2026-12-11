#!/usr/bin/env node
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { HostEnvironmentSchema } from "@renderbench/core";
import { generateSeed, runExperiment, type Urls } from "@renderbench/runner";
import { loadExperiment } from "./load-experiment.ts";

const USAGE = `usage:
  rbench run <experiment file> [--resume <partial file>] [--strict]
  rbench check
  rbench build-stats
  rbench upload <result or build-stats file>
  rbench report <result file> [--out <directory>]
  rbench urls <url>... [--network <p>]... [--cpu <n>]... [--cache <m>]... [--repetitions <n>] [--warmup <n>] [--seed <n>] [--name <name>]`;

// Defaults match the Docker environment (REQ-RUN-013).
const urls: Urls = {
	shop: process.env.RB_SHOP_URL ?? "http://test-shop:3000",
	ppr: process.env.RB_PPR_URL ?? "http://test-shop-ppr:3001",
	api: process.env.RB_API_URL ?? "http://mock-api:4000",
};

async function run(args: string[]): Promise<number> {
	const { positionals, values } = parseArgs({
		args,
		allowPositionals: true,
		options: { resume: { type: "string" }, strict: { type: "boolean" } },
	});
	const [file] = positionals;
	if (file === undefined || positionals.length > 1) {
		console.error(USAGE);
		return 1;
	}
	const loaded = await loadExperiment(file);
	if (!loaded.ok) {
		console.error(
			`invalid experiment ${file}:\n  ${loaded.problems.join("\n  ")}`,
		);
		return 1;
	}
	// Host metadata comes from the bench launcher, which can see git and Docker (ADR-005).
	const host = HostEnvironmentSchema.safeParse(
		JSON.parse(process.env.RB_ENVIRONMENT ?? "null"),
	);
	if (!host.success) {
		console.error(
			"RB_ENVIRONMENT is missing or invalid; start experiments with `pnpm bench <experiment file>`.",
		);
		return 1;
	}
	const { failed } = await runExperiment({
		config: loaded.config,
		seed: loaded.config.seed ?? generateSeed(),
		host: host.data,
		urls,
		resultsDir: resolve("results"),
		resume: values.resume,
	});
	// Recorded failures change the exit code only with --strict (REQ-CLI-001).
	return values.strict && failed > 0 ? 1 : 0;
}

async function main(argv: string[]): Promise<number> {
	const [command, ...rest] = argv;
	if (command === "run") return run(rest);
	if (command === "report") {
		const { report } = await import("./report/index.ts");
		return report(rest);
	}
	if (command === "urls") {
		const { urls: measureUrls } = await import("./urls.ts");
		return measureUrls(rest);
	}
	if (command === "upload") {
		const { upload } = await import("./upload.ts");
		return upload(rest);
	}
	if (command === "build-stats") {
		const { buildStats } = await import("./build-stats/index.ts");
		return buildStats(urls);
	}
	if (command === "check") {
		const { check } = await import("./check.ts");
		return check(urls);
	}
	console.error(USAGE);
	return 1;
}

main(process.argv.slice(2)).then(
	(code) => {
		process.exitCode = code;
	},
	(error: unknown) => {
		console.error(error instanceof Error ? error.message : error);
		process.exitCode = 1;
	},
);
