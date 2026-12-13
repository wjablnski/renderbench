import { defineExperiment } from "@renderbench/runner";
import thesis from "../thesis.ts";

// Part 2 of 6 of the thesis series (~3.5 h): Fast 4G, both CPU slowdowns.
export default defineExperiment({
	...thesis,
	name: "thesis-2-fast-4g",
	networkProfiles: ["fast-4g"],
});
