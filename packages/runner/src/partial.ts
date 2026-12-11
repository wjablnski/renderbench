import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import {
	type Environment,
	type ExperimentConfig,
	type Measurement,
	MeasurementSchema,
	type PartialHeader,
	PartialHeaderSchema,
} from "@renderbench/core";

export type Partial = {
	header: PartialHeader;
	measurements: Measurement[];
	interruptions: { resumedAt: string }[];
};

export const measurementLine = (m: Measurement) =>
	`${JSON.stringify({ type: "measurement", ...m })}\n`;
export const headerLine = (h: Omit<PartialHeader, "type">) =>
	`${JSON.stringify({ type: "header", ...h })}\n`;
export const resumeLine = (resumedAt: string) =>
	`${JSON.stringify({ type: "resume", resumedAt })}\n`;

/** Reads a partial file; a truncated last line (crash mid-write) is ignored, any other damage is an error. */
export function readPartial(path: string): Partial {
	const lines = readFileSync(path, "utf8").split("\n").filter(Boolean);
	const parsed: unknown[] = [];
	lines.forEach((line, i) => {
		try {
			parsed.push(JSON.parse(line));
		} catch (error) {
			if (i < lines.length - 1) throw new Error(`${path}:${i + 1}: ${error}`);
		}
	});
	const [first, ...rest] = parsed;
	const header = PartialHeaderSchema.parse(first);
	const measurements: Measurement[] = [];
	const interruptions: { resumedAt: string }[] = [];
	for (const line of rest as { type?: unknown; resumedAt?: unknown }[]) {
		if (line.type === "resume" && typeof line.resumedAt === "string") {
			interruptions.push({ resumedAt: line.resumedAt });
		} else if (line.type === "measurement") {
			const { type: _, ...measurement } = line;
			measurements.push(MeasurementSchema.parse(measurement));
		} else {
			throw new Error(`${path}: unexpected line ${JSON.stringify(line)}`);
		}
	}
	return { header, measurements, interruptions };
}

/** Paths at which two JSON-like values differ, e.g. `environment.versions.next`. */
export function differences(a: unknown, b: unknown, path = ""): string[] {
	if (isDeepStrictEqual(a, b)) return [];
	if (
		typeof a === "object" &&
		typeof b === "object" &&
		a !== null &&
		b !== null &&
		!Array.isArray(a) &&
		!Array.isArray(b)
	) {
		const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
		return [...keys].flatMap((key) =>
			differences(
				(a as Record<string, unknown>)[key],
				(b as Record<string, unknown>)[key],
				path ? `${path}.${key}` : key,
			),
		);
	}
	return [path || "(root)"];
}

/**
 * Why a partial file cannot be resumed with the current configuration and environment (REQ-RUN-021).
 * The CPU calibration is a fresh measurement each start, so it is not compared.
 */
export function resumeMismatch(
	header: PartialHeader,
	config: ExperimentConfig,
	environment: Environment,
): string[] {
	const { cpuCalibrationMs: _a, ...before } = header.environment;
	const { cpuCalibrationMs: _b, ...now } = environment;
	return [
		...differences(header.config, config, "config"),
		...differences(before, now, "environment"),
	];
}
