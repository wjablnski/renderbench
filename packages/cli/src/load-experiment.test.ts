import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { loadExperiment } from "./load-experiment.ts";

const experiments = join(import.meta.dirname, "../../../experiments");

test.each(["smoke.ts", "thesis.ts"])(
	"the shipped %s is valid",
	async (file) => {
		const loaded = await loadExperiment(join(experiments, file));
		expect(loaded.ok).toBe(true);
	},
);

test("reports every problem of an invalid experiment", async () => {
	const dir = mkdtempSync(join(tmpdir(), "rbench-"));
	const file = join(dir, "bad.mjs");
	writeFileSync(
		file,
		`export default { name: "Bad", strategies: [], pages: ["list"], networkProfiles: ["none"], cpuSlowdowns: [1], latenciesMs: [0], cacheModes: ["cold"], repetitions: 0, warmupRounds: 0 };`,
	);
	const loaded = await loadExperiment(file);
	expect(loaded).toEqual({
		ok: false,
		problems: [
			expect.stringMatching(/^name: /),
			expect.stringMatching(/^strategies: /),
			expect.stringMatching(/^repetitions: /),
		],
	});
});

test("reports a file that cannot be loaded", async () => {
	const loaded = await loadExperiment("does-not-exist.ts");
	expect(loaded.ok).toBe(false);
});
