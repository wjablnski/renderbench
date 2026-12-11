import { ExperimentResultSchema } from "@renderbench/core";
import { saveExperiment } from "@renderbench/db";
import { database } from "../../../lib/db.ts";
import { fromEnvironment, uploadHandler } from "../../../lib/upload.ts";

export const POST = uploadHandler(
	ExperimentResultSchema,
	saveExperiment,
	fromEnvironment(database),
);
