// `pnpm experiment <experiment file> [--strict]`: the whole path in one command (feature 010).
// 1. Resumes the newest unfinished run of this experiment, or starts a new one (`pnpm bench`).
// 2. Writes the report next to the result (`results/<stamp>-<name>-report/`).
// 3. Starts the local dashboard if needed and uploads the result to its database.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, renameSync } from "node:fs";
import { join } from "node:path";
import { loadExperiment } from "./load-experiment.ts";

const root = join(import.meta.dirname, "../../..");
const results = join(root, "results");
const cli = join(import.meta.dirname, "main.ts");

function run(command: string, args: string[], env?: NodeJS.ProcessEnv): number {
	const result = spawnSync(command, args, {
		cwd: root,
		stdio: "inherit",
		env: { ...process.env, ...env },
	});
	return result.status ?? 1;
}

const list = () => (existsSync(results) ? readdirSync(results) : []);

// `<stamp>-<name>`: the stamp is fixed-width, so `my-thesis` never matches `thesis`.
const named = (name: string, suffix: string) => (f: string) =>
	/^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}Z-/.test(f) &&
	f.slice(21) === `${name}${suffix}`;

/** The newest `<stamp>-<name>.partial.jsonl` without its final `.json` (stamps sort as text). */
export function unfinished(files: string[], name: string): string | undefined {
	return files
		.filter(named(name, ".partial.jsonl"))
		.filter((f) => !files.includes(f.replace(/\.partial\.jsonl$/, ".json")))
		.sort()
		.at(-1);
}

/** The result file the run produced: the resumed partial's `.json`, or the new `-<name>.json`. */
export function produced(
	before: string[],
	after: string[],
	name: string,
	resumed: string | undefined,
): string | undefined {
	if (resumed) {
		const json = resumed.replace(/\.partial\.jsonl$/, ".json");
		return after.includes(json) ? json : undefined;
	}
	return after
		.filter((f) => named(name, ".json")(f) && !before.includes(f))
		.sort()
		.at(-1);
}

async function main(argv: string[]): Promise<number> {
	const fresh = argv.includes("--fresh");
	const [file, ...rest] = argv.filter((a) => a !== "--fresh");
	if (file === undefined) {
		console.error(
			"usage: pnpm experiment <experiment file> [--strict] [--fresh]",
		);
		return 1;
	}
	const loaded = await loadExperiment(file);
	if (!loaded.ok) {
		console.error(
			`invalid experiment ${file}:\n  ${loaded.problems.join("\n  ")}`,
		);
		return 1;
	}
	const { name } = loaded.config;

	const before = list();
	let partial = unfinished(before, name);
	if (partial && fresh) {
		// Kept for the record, ignored from now on.
		const abandoned = partial.replace(/\.partial\.jsonl$/, ".abandoned.jsonl");
		renameSync(join(results, partial), join(results, abandoned));
		console.log(
			`starting over; the unfinished run is kept as results/${abandoned}`,
		);
		partial = undefined;
	}
	if (partial) console.log(`resuming the unfinished run results/${partial}`);
	const resume = partial ? ["--resume", join("results", partial)] : [];
	const measured = run(process.execPath, [
		join(import.meta.dirname, "bench.ts"),
		file,
		...resume,
		...rest,
	]);
	const result = produced(before, list(), name, partial);
	if (!result) {
		console.error(
			partial
				? `\nthe run did not finish; measurements so far are kept. Run the same command again to resume.\nIf resuming is refused because the environment changed (new commit or images), start over with --fresh.`
				: "\nthe run did not finish; measurements so far are kept. Run the same command again to resume.",
		);
		return measured || 1;
	}
	const path = join("results", result);

	console.log(`\nresult: ${path}\nwriting the report…`);
	if (run(process.execPath, [cli, "report", path]) !== 0) return 1;

	console.log("starting the dashboard and uploading…");
	if (
		run("docker", [
			"compose",
			"--profile",
			"db",
			"up",
			"--detach",
			"--build",
			"--wait",
			"postgres",
			"dashboard",
		]) !== 0
	) {
		console.error(
			`the dashboard did not start; upload later with: pnpm upload ${path}`,
		);
		return 1;
	}
	const uploaded = run(process.execPath, [cli, "upload", path], {
		RB_UPLOAD_URL: process.env.RB_UPLOAD_URL ?? "http://localhost:3002",
		RB_UPLOAD_TOKEN: process.env.RB_UPLOAD_TOKEN ?? "local-token",
	});
	if (uploaded !== 0) return 1;
	console.log(
		`\ndone:\n  result      ${path}\n  report      ${path.replace(/\.json$/, "-report")}\n  dashboard   http://localhost:3002`,
	);
	// --strict: recorded failed measurements still change the exit code (REQ-CLI-001).
	return measured;
}

if (import.meta.main) process.exitCode = await main(process.argv.slice(2));
