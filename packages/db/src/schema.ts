import {
	bigint,
	bigserial,
	doublePrecision,
	index,
	integer,
	jsonb,
	pgTable,
	text,
	timestamp,
	unique,
	uuid,
} from "drizzle-orm/pg-core";

const at = (name: string) =>
	timestamp(name, { withTimezone: true, mode: "string" });

export const experiments = pgTable("experiments", {
	id: uuid().primaryKey().defaultRandom(),
	/** SHA-256 of the uploaded file's canonical JSON; a second upload of the same file is a conflict (REQ-UP-004). */
	contentHash: text("content_hash").notNull().unique(),
	name: text().notNull(),
	seed: bigint({ mode: "number" }).notNull(),
	startedAt: at("started_at").notNull(),
	finishedAt: at("finished_at").notNull(),
	uploadedAt: at("uploaded_at").notNull().defaultNow(),
	config: jsonb().notNull(),
	environment: jsonb().notNull(),
	interruptions: jsonb().notNull(),
});

export const runs = pgTable(
	"runs",
	{
		id: uuid().primaryKey().defaultRandom(),
		experimentId: uuid("experiment_id")
			.notNull()
			.references(() => experiments.id, { onDelete: "cascade" }),
		strategy: text().notNull(),
		page: text().notNull(),
		networkProfile: text("network_profile").notNull(),
		cpuSlowdown: doublePrecision("cpu_slowdown").notNull(),
		latencyMs: integer("latency_ms").notNull(),
		cacheMode: text("cache_mode").notNull(),
	},
	(t) => [
		unique("runs_combination_unique").on(
			t.experimentId,
			t.strategy,
			t.page,
			t.networkProfile,
			t.cpuSlowdown,
			t.latencyMs,
			t.cacheMode,
		),
	],
);

export const measurements = pgTable(
	"measurements",
	{
		id: bigserial({ mode: "number" }).primaryKey(),
		runId: uuid("run_id")
			.notNull()
			.references(() => runs.id, { onDelete: "cascade" }),
		index: integer().notNull(),
		round: integer().notNull(),
		position: integer().notNull(),
		startedAt: at("started_at").notNull(),
		durationMs: doublePrecision("duration_ms").notNull(),
		lcp: doublePrecision(),
		cls: doublePrecision(),
		fcp: doublePrecision(),
		ttfb: doublePrecision(),
		inp: doublePrecision(),
		tbt: doublePrecision(),
		error: text(),
	},
	(t) => [index().on(t.runId)],
);

export const buildStats = pgTable("build_stats", {
	id: uuid().primaryKey().defaultRandom(),
	contentHash: text("content_hash").notNull().unique(),
	createdAt: at("created_at").notNull(),
	uploadedAt: at("uploaded_at").notNull().defaultNow(),
	environment: jsonb().notNull(),
	routes: jsonb().notNull(),
});
