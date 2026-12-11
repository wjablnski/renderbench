import { median } from "@renderbench/core";
import { fixtureResult } from "@renderbench/core/fixture";
import { sql } from "drizzle-orm";
import {
	afterAll,
	beforeAll,
	beforeEach,
	describe,
	expect,
	test,
} from "vitest";
import { connect } from "./client.ts";
import { migrateDatabase } from "./migrate.ts";
import { DuplicateUploadError, saveExperiment } from "./save.ts";

// Integration tests against a real Postgres (NFR-DB-001). CI provides DATABASE_URL; locally:
// docker compose --profile db up -d --wait postgres
// DATABASE_URL=postgres://renderbench:renderbench@127.0.0.1:5432/renderbench
const url = process.env.DATABASE_URL;
if (!url)
	console.warn("DATABASE_URL not set: database integration tests skipped");

describe.skipIf(!url)("saveExperiment", () => {
	const { db, close } = connect(url ?? "");
	const count = async (table: string) =>
		Number(
			(await db.execute(sql.raw(`select count(*) from ${table}`)))[0]?.count,
		);

	beforeAll(() => migrateDatabase(url ?? ""));
	beforeEach(async () => {
		await db.execute(
			sql`truncate experiments, runs, measurements, build_stats cascade`,
		);
	});
	afterAll(() => close());

	test("stores experiment, runs and measurements and refreshes the aggregates", async () => {
		const result = fixtureResult(10);
		const id = await saveExperiment(db, result);
		expect(id).toMatch(/^[0-9a-f-]{36}$/);
		expect(await count("runs")).toBe(2);
		expect(await count("measurements")).toBe(20);

		const rows = await db.execute(
			sql`select r.strategy, a.n, a.median from run_aggregates a join runs r on r.id = a.run_id where a.metric = 'lcp' order by r.strategy`,
		);
		const ssg = result.measurements.flatMap((m) =>
			m.combination.strategy === "ssg" &&
			"metrics" in m &&
			m.metrics.lcp !== null
				? [m.metrics.lcp]
				: [],
		);
		expect(rows.map((r) => [r.strategy, r.n])).toEqual([
			["ssg", 10],
			["ssr", 9],
		]);
		// percentile_cont matches core's quantile definition.
		expect(rows[0]?.median).toBe(median(ssg));
	});

	test("rejects a second upload of the same file and keeps one copy", async () => {
		const result = fixtureResult(3);
		await saveExperiment(db, result);
		await expect(saveExperiment(db, result)).rejects.toBeInstanceOf(
			DuplicateUploadError,
		);
		expect(await count("experiments")).toBe(1);
	});

	test("stores nothing when any row fails (one transaction)", async () => {
		const result = fixtureResult(3);
		const last = result.measurements.at(-1);
		if (last) last.round = 2 ** 40; // valid JSON integer, too large for a Postgres integer column
		await expect(saveExperiment(db, result)).rejects.toThrow();
		expect(await count("experiments")).toBe(0);
		expect(await count("runs")).toBe(0);
	});
});
