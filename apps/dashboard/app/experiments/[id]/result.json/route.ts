import { getExperiment, getMeasurementRows } from "../../../../lib/queries.ts";
import { fileStem, toResult } from "../../../../lib/result.ts";

/** The whole experiment as a result file, ready for `rbench report` (feature 012). */
export async function GET(
	_: Request,
	{ params }: RouteContext<"/experiments/[id]/result.json">,
) {
	const { id } = await params;
	const experiment = await getExperiment(id);
	if (!experiment) return new Response("Not found", { status: 404 });
	const result = toResult(experiment, await getMeasurementRows(id));
	return new Response(`${JSON.stringify(result, null, "\t")}\n`, {
		headers: {
			"Content-Type": "application/json; charset=utf-8",
			"Content-Disposition": `attachment; filename="${fileStem(experiment)}.json"`,
		},
	});
}
