import { defineExperiment } from "@renderbench/runner";

// Quick end-to-end check (CI): every strategy and page once, no throttling, no warm-up (REQ-CFG-004).
export default defineExperiment({
	name: "smoke",
	strategies: ["csr", "ssr", "ssg", "isr", "rsc-streaming", "ppr"],
	pages: ["list", "product"],
	networkProfiles: ["none"],
	cpuSlowdowns: [1],
	latenciesMs: [0],
	cacheModes: ["cold"],
	repetitions: 1,
	warmupRounds: 0,
});
