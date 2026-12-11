import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { gzipSync } from "node:zlib";
import { BuildStatsSchema, ExperimentResultSchema } from "@renderbench/core";

const USAGE =
	"usage: rbench upload <result or build-stats file>  (env: RB_UPLOAD_URL, RB_UPLOAD_TOKEN)";

/** `rbench upload` (REQ-UP-006): validates locally, gzips, posts to the dashboard. Returns the exit code. */
export async function upload(args: string[]): Promise<number> {
	const { positionals } = parseArgs({ args, allowPositionals: true });
	const [file] = positionals;
	const base = process.env.RB_UPLOAD_URL;
	const token = process.env.RB_UPLOAD_TOKEN;
	if (file === undefined || positionals.length > 1 || !base || !token) {
		console.error(USAGE);
		return 1;
	}

	let value: unknown;
	try {
		value = JSON.parse(readFileSync(file, "utf8"));
	} catch (error) {
		console.error(`cannot read ${file}: ${error}`);
		return 1;
	}
	const result = ExperimentResultSchema.safeParse(value);
	const build = BuildStatsSchema.safeParse(value);
	const target = result.success
		? "experiments"
		: build.success
			? "build-stats"
			: undefined;
	if (!target) {
		console.error(
			`${file} is neither a valid result nor a valid build-stats file:\n  ${result.error?.issues
				.slice(0, 20)
				.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
				.join("\n  ")}`,
		);
		return 1;
	}

	const url = new URL(`/api/${target}`, base);
	const response = await fetch(url, {
		method: "POST",
		headers: {
			authorization: `Bearer ${token}`,
			"content-type": "application/gzip",
		},
		body: gzipSync(JSON.stringify(value)),
	});
	const body = await response.text();
	if (!response.ok) {
		console.error(`upload to ${url} failed: ${response.status} ${body}`);
		return 1;
	}
	console.log(`uploaded ${file} to ${url}: ${body}`);
	return 0;
}
