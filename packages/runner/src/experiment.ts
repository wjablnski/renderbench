import type { ExperimentConfig } from "@renderbench/core";

/** Types an experiment file; validation happens when the CLI loads it (REQ-CFG-002). */
export function defineExperiment(config: ExperimentConfig): ExperimentConfig {
	return config;
}
