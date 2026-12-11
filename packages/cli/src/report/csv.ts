import type { Measurement } from "@renderbench/core";

const COLUMNS = [
	"index",
	"round",
	"position",
	"startedAt",
	"durationMs",
	"strategy",
	"page",
	"networkProfile",
	"cpuSlowdown",
	"latencyMs",
	"cacheMode",
	"lcp",
	"cls",
	"fcp",
	"ttfb",
	"inp",
	"tbt",
	"error",
] as const;

/** RFC 4180: quote fields containing a comma, quote or line break; double inner quotes. */
function field(value: string | number | null | undefined): string {
	const text = value === null || value === undefined ? "" : String(value);
	return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** One row per measurement, every metric (empty when missing) and the failure message (REQ-REP-007). */
export function toCsv(measurements: readonly Measurement[]): string {
	const rows = measurements.map((m) => {
		const metrics = "metrics" in m ? m.metrics : undefined;
		const row: Record<
			(typeof COLUMNS)[number],
			string | number | null | undefined
		> = {
			index: m.index,
			round: m.round,
			position: m.position,
			startedAt: m.startedAt,
			durationMs: m.durationMs,
			...m.combination,
			lcp: metrics?.lcp,
			cls: metrics?.cls,
			fcp: metrics?.fcp,
			ttfb: metrics?.ttfb,
			inp: metrics?.inp,
			tbt: metrics?.tbt,
			error: "error" in m ? m.error : undefined,
		};
		return COLUMNS.map((column) => field(row[column])).join(",");
	});
	return `${[COLUMNS.join(","), ...rows].join("\r\n")}\r\n`;
}
