import { defineExperiment } from "@renderbench/runner";
import thesis from "../thesis.ts";

// Part 1 of 6 of the thesis series (~3 h): no network throttling, both CPU slowdowns. Every part measures all
// strategies together, so strategies are always compared within one session (feature 013).
export default defineExperiment({
	...thesis,
	name: "thesis-1-none",
	networkProfiles: ["none"],
});
