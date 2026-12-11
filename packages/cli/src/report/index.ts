import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { ExperimentResultSchema } from "@renderbench/core";
import { analyse } from "./analyse.ts";
import { buildReport } from "./build.ts";
import { toCsv } from "./csv.ts";
import { renderHtml, renderMarkdown } from "./render.ts";

const USAGE = "usage: rbench report <result file> [--out <directory>]";

/** `rbench report` (REQ-REP-001, -002, -008). Returns the exit code. */
export function report(args: string[]): number {
	const { positionals, values } = parseArgs({
		args,
		allowPositionals: true,
		options: { out: { type: "string" } },
	});
	const [file] = positionals;
	if (file === undefined || positionals.length > 1) {
		console.error(USAGE);
		return 1;
	}

	let json: unknown;
	try {
		json = JSON.parse(readFileSync(file, "utf8"));
	} catch (error) {
		console.error(`cannot read ${file}: ${error}`);
		return 1;
	}
	const parsed = ExperimentResultSchema.safeParse(json);
	if (!parsed.success) {
		console.error(
			`invalid result file ${file}:\n  ${parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`).join("\n  ")}`,
		);
		return 1;
	}

	const result = parsed.data;
	const blocks = buildReport(result, analyse(result));
	const out =
		values.out ?? join(dirname(file), `${basename(file, ".json")}-report`);
	try {
		// Not recursive: an existing directory is an error, so no report is ever overwritten (design D4).
		mkdirSync(out);
	} catch (error) {
		console.error(`cannot create ${out}: ${error}`);
		return 1;
	}
	const title = `renderbench report — ${result.config.name}`;
	writeFileSync(join(out, "report.md"), renderMarkdown(blocks), { flag: "wx" });
	writeFileSync(join(out, "report.html"), renderHtml(title, blocks), {
		flag: "wx",
	});
	writeFileSync(join(out, "measurements.csv"), toCsv(result.measurements), {
		flag: "wx",
	});
	console.log(
		`report written to ${out} (report.md, report.html, measurements.csv)`,
	);
	return 0;
}
