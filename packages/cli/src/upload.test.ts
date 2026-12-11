import { mkdtempSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { fixtureResult } from "@renderbench/core/fixture";
import { afterAll, beforeAll, expect, test } from "vitest";
import { upload } from "./upload.ts";

let received: { path: string; auth: string; body: unknown }[] = [];
let status = 201;
const server = createServer(async (req: IncomingMessage, res) => {
	const chunks: Buffer[] = [];
	for await (const chunk of req) chunks.push(chunk as Buffer);
	received.push({
		path: req.url ?? "",
		auth: req.headers.authorization ?? "",
		body: JSON.parse(gunzipSync(Buffer.concat(chunks)).toString()),
	});
	res
		.writeHead(status, { "content-type": "application/json" })
		.end('{"id":"x"}');
});

const dir = mkdtempSync(join(tmpdir(), "rbench-upload-"));
const file = (name: string, value: unknown) => {
	const path = join(dir, name);
	writeFileSync(path, JSON.stringify(value));
	return path;
};

beforeAll(async () => {
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	process.env.RB_UPLOAD_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
	process.env.RB_UPLOAD_TOKEN = "t0ken";
});
afterAll(() => {
	server.close();
});

test("posts a gzipped result to /api/experiments with the token", async () => {
	received = [];
	status = 201;
	const result = fixtureResult(2);
	expect(await upload([file("r.json", result)])).toBe(0);
	expect(received).toEqual([
		{ path: "/api/experiments", auth: "Bearer t0ken", body: result },
	]);
});

test("fails on a non-2xx answer and on an invalid file", async () => {
	received = [];
	status = 409;
	expect(await upload([file("r2.json", fixtureResult(2))])).toBe(1);
	expect(await upload([file("bad.json", { hello: 1 })])).toBe(1);
	expect(received).toHaveLength(1);
});
