import { defineExperiment } from "@renderbench/runner";

// The thesis series: full factorial design, 30 measured repetitions after 3 warm-up rounds (REQ-CFG-004).
// Measured in six parts of a few hours each (experiments/thesis/, `pnpm experiment experiments/thesis`).
export default defineExperiment({
	name: "thesis",
	strategies: ["csr", "ssr", "ssg", "isr", "rsc-streaming", "ppr"],
	pages: ["list", "product"],
	networkProfiles: ["none", "fast-4g", "slow-3g"],
	cpuSlowdowns: [1, 4],
	latenciesMs: [0, 100, 300, 1000],
	cacheModes: ["cold", "warm"],
	repetitions: 30,
	warmupRounds: 3,
});
