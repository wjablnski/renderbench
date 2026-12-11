import { gzipSync } from "node:zlib";
import { ExperimentResultSchema } from "@renderbench/core";
import { fixtureResult } from "@renderbench/core/fixture";
import {
	connect,
	type Db,
	DuplicateUploadError,
	saveExperiment,
} from "@renderbench/db";
import { migrateDatabase } from "@renderbench/db/src/migrate.ts";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { MAX_COMPRESSED_BYTES, uploadHandler } from "./upload.ts";

const TOKEN = "s3cret-token";
const noDb = (): Db => {
	throw new Error("database must not be touched");
};
const post = (body: BodyInit | null, token: string | null = TOKEN) =>
	new Request("http://localhost/api/experiments", {
		method: "POST",
		headers: token === null ? {} : { authorization: `Bearer ${token}` },
		body,
	});
const gz = (value: unknown) => gzipSync(JSON.stringify(value));

describe("without a database", () => {
	const saved: unknown[] = [];
	const handler = uploadHandler(
		ExperimentResultSchema,
		async (_db, value) => {
			if (saved.length > 0) throw new DuplicateUploadError();
			saved.push(value);
			return "id-1";
		},
		{ token: () => TOKEN, db: () => ({}) as Db },
	);

	test("503 when no token is configured", async () => {
		const disabled = uploadHandler(ExperimentResultSchema, saveExperiment, {
			token: () => undefined,
			db: noDb,
		});
		expect((await disabled(post(gz({})))).status).toBe(503);
	});

	test.each([null, "", "wrong", `${TOKEN}x`])(
		"401 for token %j",
		async (token) => {
			expect((await handler(post(gz(fixtureResult()), token))).status).toBe(
				401,
			);
		},
	);

	test("400 for a body that is not gzip, not JSON, or not a valid result", async () => {
		expect((await handler(post(JSON.stringify(fixtureResult())))).status).toBe(
			400,
		);
		expect((await handler(post(gzipSync("{nope")))).status).toBe(400);
		const invalid = await handler(post(gz({ ...fixtureResult(), seed: -1 })));
		expect(invalid.status).toBe(400);
		expect(await invalid.json()).toEqual({
			error: "invalid file",
			problems: [expect.stringMatching(/^seed: /)],
		});
	});

	test("413 for an oversized body and for a gzip bomb", async () => {
		expect(
			(await handler(post(new Uint8Array(MAX_COMPRESSED_BYTES + 1)))).status,
		).toBe(413);
		const bomb = gzipSync(Buffer.alloc(101 * 2 ** 20, 32));
		expect(bomb.byteLength).toBeLessThan(MAX_COMPRESSED_BYTES);
		expect((await handler(post(bomb))).status).toBe(413);
	});

	test("201 then 409 for the same file", async () => {
		const first = await handler(post(gz(fixtureResult())));
		expect(first.status).toBe(201);
		expect(await first.json()).toEqual({ id: "id-1" });
		expect((await handler(post(gz(fixtureResult())))).status).toBe(409);
	});
});

// Its own database: these tests empty the tables (see packages/db/src/save.test.ts).
const url = process.env.TEST_DATABASE_URL;
describe.skipIf(!url)("with Postgres", () => {
	const { db, close } = connect(url ?? "");
	const handler = uploadHandler(ExperimentResultSchema, saveExperiment, {
		token: () => TOKEN,
		db: () => db,
	});
	beforeAll(async () => {
		await migrateDatabase(url ?? "");
		await db.execute(
			sql`truncate experiments, runs, measurements, build_stats cascade`,
		);
	});
	afterAll(() => close());

	test("stores an upload and rejects the duplicate", async () => {
		const result = fixtureResult(4);
		expect((await handler(post(gz(result)))).status).toBe(201);
		expect((await handler(post(gz(result)))).status).toBe(409);
		const [row] = await db.execute(
			sql`select count(*)::int as n from measurements`,
		);
		expect(row?.n).toBe(8);
	});
});
