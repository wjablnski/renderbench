import { toCsv } from "@renderbench/core";
import { getExperiment, getMeasurementRows } from "../../../../lib/queries.ts";
import { fileStem, toResult } from "../../../../lib/result.ts";

/** One row per measurement, the same CSV as `rbench report` writes (feature 012). */
export async function GET(
	_: Request,
	{ params }: RouteContext<"/experiments/[id]/measurements.csv">,
) {
	const { id } = await params;
	const experiment = await getExperiment(id);
	if (!experiment) return new Response("Not found", { status: 404 });
	const { measurements } = toResult(experiment, await getMeasurementRows(id));
	return new Response(toCsv(measurements), {
		headers: {
			"Content-Type": "text/csv; charset=utf-8",
			"Content-Disposition": `attachment; filename="${fileStem(experiment)}-measurements.csv"`,
		},
	});
}
