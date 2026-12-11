import { appendFileSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Environment, Measurement } from "@renderbench/core";
import { describe, expect, test } from "vitest";
import { defineExperiment } from "./experiment.ts";
import {
	differences,
	headerLine,
	measurementLine,
	readPartial,
	resumeLine,
	resumeMismatch,
} from "./partial.ts";

const smoke = defineExperiment({
	name: "smoke",
	strategies: ["csr", "ssr"],
	pages: ["list"],
	networkProfiles: ["none"],
	cpuSlowdowns: [1],
	latenciesMs: [0],
	cacheModes: ["cold"],
	repetitions: 1,
	warmupRounds: 0,
});
const environment: Environment = {
	commit: "a".repeat(40),
	dirty: false,
	docker: { version: "29.10.1", cpus: 12, memoryBytes: 1, kernel: "6.18" },
	containers: { runner: { image: "sha256:1", cpuset: "7-10", memoryBytes: 4 } },
	host: { cpuModel: "x", logicalCores: 12, memoryBytes: 1, os: "linux" },
	versions: {
		node: "26.14.0",
		next: "16.5.0",
		react: "19.3.1",
		playwright: "1.65.2",
		chromium: "159.0",
		webVitals: "6.2.3",
	},
	cpuCalibrationMs: 20,
};
const measurement = (index: number): Measurement => ({
	index,
	round: 0,
	position: index,
	startedAt: "2026-12-11T10:00:00.000Z",
	durationMs: 1000,
	combination: {
		strategy: "ssr",
		page: "list",
		networkProfile: "none",
		cpuSlowdown: 1,
		latencyMs: 0,
		cacheMode: "cold",
	},
	metrics: { lcp: 1, cls: 0, fcp: 1, ttfb: 1, inp: null, tbt: 0 },
});

function partialFile(...extra: string[]): string {
	const file = join(mkdtempSync(join(tmpdir(), "rbench-")), "x.partial.jsonl");
	writeFileSync(
		file,
		headerLine({
			config: smoke,
			seed: 7,
			environment,
			startedAt: "2026-12-11T10:00:00.000Z",
		}),
	);
	for (const line of extra) appendFileSync(file, line);
	return file;
}

describe("readPartial", () => {
	test("reads header, measurements and interruptions", () => {
		const file = partialFile(
			measurementLine(measurement(0)),
			resumeLine("2026-12-11T11:00:00.000Z"),
			measurementLine(measurement(1)),
		);
		const partial = readPartial(file);
		expect(partial.header.seed).toBe(7);
		expect(partial.measurements.map((m) => m.index)).toEqual([0, 1]);
		expect(partial.interruptions).toEqual([
			{ resumedAt: "2026-12-11T11:00:00.000Z" },
		]);
	});

	test("ignores a truncated last line but rejects damage elsewhere", () => {
		const line = measurementLine(measurement(1));
		const truncated = line.slice(0, 20);
		expect(
			readPartial(partialFile(measurementLine(measurement(0)), truncated))
				.measurements,
		).toHaveLength(1);
		expect(() => readPartial(partialFile(`${truncated}\n`, line))).toThrow();
	});
});

describe("resumeMismatch", () => {
	test("accepts the same config and environment, ignoring the CPU calibration", () => {
		const header = readPartial(partialFile()).header;
		expect(
			resumeMismatch(header, smoke, { ...environment, cpuCalibrationMs: 25 }),
		).toEqual([]);
	});

	test("lists every differing field", () => {
		const header = readPartial(partialFile()).header;
		expect(
			resumeMismatch(
				header,
				{ ...smoke, repetitions: 2 },
				{
					...environment,
					dirty: true,
					versions: { ...environment.versions, next: "16.6.0" },
				},
			),
		).toEqual([
			"config.repetitions",
			"environment.dirty",
			"environment.versions.next",
		]);
	});
});

test("differences reports array changes at the array's path", () => {
	expect(differences({ a: [1, 2] }, { a: [1, 3] })).toEqual(["a"]);
	expect(differences({ a: 1 }, { b: 1 })).toEqual(["a", "b"]);
});
