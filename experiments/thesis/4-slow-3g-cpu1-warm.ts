import { defineExperiment } from "@renderbench/runner";
import thesis from "../thesis.ts";

// Part 4 of 6 of the thesis series (~4 h): Slow 3G loads take about 5× longer, so this profile is split by CPU
// slowdown and cache mode.
export default defineExperiment({
	...thesis,
	name: "thesis-4-slow-3g-cpu1-warm",
	networkProfiles: ["slow-3g"],
	cpuSlowdowns: [1],
	cacheModes: ["warm"],
});
