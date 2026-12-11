import { z } from "zod";

export const STRATEGIES = [
	"csr",
	"ssr",
	"ssg",
	"isr",
	"rsc-streaming",
	"ppr",
] as const;
export const PAGES = ["list", "product"] as const;
export const NETWORK_PROFILES = ["none", "fast-4g", "slow-3g"] as const;
export const CACHE_MODES = ["cold", "warm"] as const;
export const MAX_LATENCY_MS = 10_000;

/** A dimension: at least one value, no duplicates (a duplicate would silently double a combination's weight). */
function dimension<T extends z.ZodType>(item: T) {
	return z
		.array(item)
		.min(1)
		.refine((values) => new Set(values).size === values.length, {
			error: "values must be unique",
		});
}

const latencyMs = z.int().min(0).max(MAX_LATENCY_MS);
const seed = z.int().min(0).max(0xffff_ffff);

export const ExperimentConfigSchema = z.strictObject({
	// Part of the result file name, so restricted to safe characters.
	name: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/, {
		error: "use lowercase letters, digits and hyphens (max 64)",
	}),
	strategies: dimension(z.enum(STRATEGIES)),
	pages: dimension(z.enum(PAGES)),
	networkProfiles: dimension(z.enum(NETWORK_PROFILES)),
	cpuSlowdowns: dimension(z.number().min(1)),
	latenciesMs: dimension(latencyMs),
	cacheModes: dimension(z.enum(CACHE_MODES)),
	repetitions: z.int().min(1),
	warmupRounds: z.int().min(0),
	seed: seed.optional(),
});

export const CombinationSchema = z.strictObject({
	strategy: z.enum(STRATEGIES),
	page: z.enum(PAGES),
	networkProfile: z.enum(NETWORK_PROFILES),
	cpuSlowdown: z.number().min(1),
	latencyMs,
	cacheMode: z.enum(CACHE_MODES),
});

const metric = z.number().min(0).nullable();

const measurementBase = {
	index: z.int().min(0),
	round: z.int().min(0),
	position: z.int().min(0),
	startedAt: z.iso.datetime(),
	durationMs: z.number().min(0),
	combination: CombinationSchema,
};

export const MeasurementSchema = z.union([
	z.strictObject({
		...measurementBase,
		metrics: z.strictObject({
			lcp: metric,
			cls: metric,
			fcp: metric,
			ttfb: metric,
			inp: metric,
			// Total Blocking Time (feature 009); files measured before it have no value.
			tbt: metric.default(null),
		}),
	}),
	z.strictObject({ ...measurementBase, error: z.string().min(1) }),
]);

const bytes = z.int().min(0);

export const EnvironmentSchema = z.strictObject({
	commit: z.string().regex(/^[0-9a-f]{40}$/),
	dirty: z.boolean(),
	docker: z.strictObject({
		version: z.string(),
		cpus: z.int().min(1),
		memoryBytes: bytes,
		kernel: z.string(),
	}),
	containers: z.record(
		z.string(),
		z.strictObject({
			image: z.string(),
			cpuset: z.string(),
			memoryBytes: bytes,
		}),
	),
	host: z.strictObject({
		cpuModel: z.string(),
		logicalCores: z.int().min(1),
		memoryBytes: bytes,
		os: z.string(),
	}),
	versions: z.strictObject({
		node: z.string(),
		next: z.string(),
		react: z.string(),
		playwright: z.string(),
		chromium: z.string(),
		webVitals: z.string(),
	}),
	cpuCalibrationMs: z.number().positive(),
});

export const ExperimentResultSchema = z.strictObject({
	schemaVersion: z.literal(1),
	config: ExperimentConfigSchema,
	seed,
	startedAt: z.iso.datetime(),
	finishedAt: z.iso.datetime(),
	interruptions: z.array(z.strictObject({ resumedAt: z.iso.datetime() })),
	environment: EnvironmentSchema,
	measurements: z.array(MeasurementSchema),
});

export type Strategy = (typeof STRATEGIES)[number];
export type Page = (typeof PAGES)[number];
export type NetworkProfile = (typeof NETWORK_PROFILES)[number];
export type CacheMode = (typeof CACHE_MODES)[number];
export type ExperimentConfig = z.infer<typeof ExperimentConfigSchema>;
export type Combination = z.infer<typeof CombinationSchema>;
export type Measurement = z.infer<typeof MeasurementSchema>;
export type Environment = z.infer<typeof EnvironmentSchema>;
export type ExperimentResult = z.infer<typeof ExperimentResultSchema>;

/** The part of the environment collected on the host by the bench launcher (ADR-005). */
export const HostEnvironmentSchema = EnvironmentSchema.omit({
	versions: true,
	cpuCalibrationMs: true,
});
export type HostEnvironment = z.infer<typeof HostEnvironmentSchema>;

/** First line of a partial result file (`*.partial.jsonl`), used to resume (REQ-RUN-020, -021). */
export const PartialHeaderSchema = z.strictObject({
	type: z.literal("header"),
	config: ExperimentConfigSchema,
	seed,
	environment: EnvironmentSchema,
	startedAt: z.iso.datetime(),
});
export type PartialHeader = z.infer<typeof PartialHeaderSchema>;

/** `results/<timestamp>-build-stats.json` (feature 005). */
export const BuildStatsSchema = z.strictObject({
	schemaVersion: z.literal(1),
	createdAt: z.iso.datetime(),
	environment: EnvironmentSchema.omit({ cpuCalibrationMs: true }),
	routes: z.array(
		z.strictObject({
			strategy: z.enum(STRATEGIES),
			page: z.enum(PAGES),
			url: z.string(),
			jsFiles: z.int().min(0),
			jsTransferBytes: z.int().min(0),
			jsDecodedBytes: z.int().min(0),
			/** Project client components referenced by the RSC payload, as `path#export`. */
			projectClientComponents: z.array(z.string()),
			/** Framework or library client components (e.g. Next.js router internals, next/image). */
			frameworkClientComponents: z.int().min(0),
		}),
	),
});
export type BuildStats = z.infer<typeof BuildStatsSchema>;

// Generic URL mode (feature 008): any http(s) pages instead of strategies × pages.

const httpUrl = z.url({ protocol: /^https?$/ });

export const UrlExperimentConfigSchema = z.strictObject({
	name: ExperimentConfigSchema.shape.name,
	urls: dimension(httpUrl),
	networkProfiles: dimension(z.enum(NETWORK_PROFILES)),
	cpuSlowdowns: dimension(z.number().min(1)),
	cacheModes: dimension(z.enum(CACHE_MODES)),
	repetitions: z.int().min(1),
	warmupRounds: z.int().min(0),
	seed: seed.optional(),
});

export const UrlConditionSchema = z.strictObject({
	url: httpUrl,
	networkProfile: z.enum(NETWORK_PROFILES),
	cpuSlowdown: z.number().min(1),
	cacheMode: z.enum(CACHE_MODES),
});

const { combination: _, ...urlMeasurementBase } = measurementBase;

export const UrlMeasurementSchema = z.union([
	z.strictObject({
		...urlMeasurementBase,
		condition: UrlConditionSchema,
		metrics: MeasurementSchema.options[0].shape.metrics,
	}),
	z.strictObject({
		...urlMeasurementBase,
		condition: UrlConditionSchema,
		error: z.string().min(1),
	}),
]);

export const UrlResultSchema = z.strictObject({
	schemaVersion: z.literal(1),
	kind: z.literal("urls"),
	config: UrlExperimentConfigSchema,
	seed,
	startedAt: z.iso.datetime(),
	finishedAt: z.iso.datetime(),
	environment: z.strictObject({
		host: EnvironmentSchema.shape.host,
		versions: EnvironmentSchema.shape.versions.omit({
			next: true,
			react: true,
		}),
		cpuCalibrationMs: EnvironmentSchema.shape.cpuCalibrationMs,
	}),
	measurements: z.array(UrlMeasurementSchema),
});

export type UrlExperimentConfig = z.infer<typeof UrlExperimentConfigSchema>;
export type UrlCondition = z.infer<typeof UrlConditionSchema>;
export type UrlMeasurement = z.infer<typeof UrlMeasurementSchema>;
export type UrlResult = z.infer<typeof UrlResultSchema>;
