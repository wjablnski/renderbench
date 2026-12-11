export { setLatency } from "./control.ts";
export { defineExperiment } from "./experiment.ts";
export { load, measure, pagePath } from "./measure.ts";
export {
	combinations,
	generateSeed,
	type PlannedMeasurement,
	plan,
} from "./plan.ts";
export {
	checkServices,
	launchBrowser,
	type RunOptions,
	runExperiment,
	type Urls,
} from "./run.ts";
