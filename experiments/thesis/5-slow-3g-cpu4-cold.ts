import { defineExperiment } from "@renderbench/runner";
import thesis from "../thesis.ts";

// Part 5 of 6 of the thesis series (~4 h): Slow 3G loads take about 5× longer, so this profile is split by CPU
// slowdown and cache mode.
export default defineExperiment({
	...thesis,
	name: "thesis-5-slow-3g-cpu4-cold",
	networkProfiles: ["slow-3g"],
	cpuSlowdowns: [4],
	cacheModes: ["cold"],
});
