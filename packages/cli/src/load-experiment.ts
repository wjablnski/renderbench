import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
	type ExperimentConfig,
	ExperimentConfigSchema,
} from "@renderbench/core";

export type Loaded =
	| { ok: true; config: ExperimentConfig }
	| { ok: false; problems: string[] };

/** Imports an experiment file's default export and validates it (REQ-CFG-002): every problem is reported. */
export async function loadExperiment(file: string): Promise<Loaded> {
	let module: { default?: unknown };
	try {
		module = await import(pathToFileURL(resolve(file)).href);
	} catch (error) {
		return { ok: false, problems: [`cannot load ${file}: ${error}`] };
	}
	const parsed = ExperimentConfigSchema.safeParse(module.default);
	if (parsed.success) return { ok: true, config: parsed.data };
	return {
		ok: false,
		problems: parsed.error.issues.map(
			(issue) => `${issue.path.join(".") || "(config)"}: ${issue.message}`,
		),
	};
}
