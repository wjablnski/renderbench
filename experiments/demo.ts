import { defineExperiment } from "@renderbench/runner";

// A short series for the dashboard demo and README screenshots (~20 min). Not thesis data.
export default defineExperiment({
	name: "demo",
	strategies: ["csr", "ssr", "ssg", "isr", "rsc-streaming", "ppr"],
	pages: ["list", "product"],
	networkProfiles: ["none", "fast-4g", "slow-3g"],
	cpuSlowdowns: [1],
	latenciesMs: [300],
	cacheModes: ["cold"],
	repetitions: 5,
	warmupRounds: 1,
});
