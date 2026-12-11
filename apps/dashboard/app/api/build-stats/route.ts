import { BuildStatsSchema } from "@renderbench/core";
import { saveBuildStats } from "@renderbench/db";
import { database } from "../../../lib/db.ts";
import { fromEnvironment, uploadHandler } from "../../../lib/upload.ts";

export const POST = uploadHandler(
	BuildStatsSchema,
	saveBuildStats,
	fromEnvironment(database),
);
