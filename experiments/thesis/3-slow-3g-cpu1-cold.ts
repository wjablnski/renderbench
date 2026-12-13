import { defineExperiment } from "@renderbench/runner";
import thesis from "../thesis.ts";

// Part 3 of 6 of the thesis series (~4 h): Slow 3G loads take about 5× longer, so this profile is split by CPU
// slowdown and cache mode.
export default defineExperiment({
	...thesis,
	name: "thesis-3-slow-3g-cpu1-cold",
	networkProfiles: ["slow-3g"],
	cpuSlowdowns: [1],
	cacheModes: ["cold"],
});
