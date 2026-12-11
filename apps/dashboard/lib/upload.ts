import { createHash, timingSafeEqual } from "node:crypto";
import { type Db, DuplicateUploadError } from "@renderbench/db";

export const MAX_COMPRESSED_BYTES = 10 * 2 ** 20;
export const MAX_DECOMPRESSED_BYTES = 100 * 2 ** 20;

type Schema<T> = {
	safeParse(value: unknown):
		| { success: true; data: T }
		| {
				success: false;
				error: { issues: { path: PropertyKey[]; message: string }[] };
		  };
};

type Deps = { token: () => string | undefined; db: () => Db };

class TooLarge extends Error {}

const json = (status: number, body: unknown) => Response.json(body, { status });

/** Reads a stream into memory, failing as soon as it exceeds `limit` bytes (no unbounded buffering). */
async function readCapped(
	stream: ReadableStream<Uint8Array>,
	limit: number,
): Promise<Uint8Array> {
	const chunks: Uint8Array[] = [];
	let size = 0;
	for await (const chunk of stream) {
		size += chunk.byteLength;
		if (size > limit) throw new TooLarge();
		chunks.push(chunk);
	}
	return Buffer.concat(chunks);
}

/** Constant-time token check: digests have equal length, so timingSafeEqual never throws (REQ-UP-002). */
function authorized(header: string | null, token: string): boolean {
	const given = header?.startsWith("Bearer ") ? header.slice(7) : "";
	const digest = (s: string) => createHash("sha256").update(s).digest();
	return given !== "" && timingSafeEqual(digest(given), digest(token));
}

/** POST handler for a gzip-compressed JSON upload validated by `schema` and stored by `save` (REQ-UP-001…-005). */
export function uploadHandler<T>(
	schema: Schema<T>,
	save: (db: Db, value: T) => Promise<string>,
	deps: Deps,
): (request: Request) => Promise<Response> {
	return async (request) => {
		const token = deps.token();
		if (!token)
			return json(503, {
				error: "uploads are disabled: UPLOAD_TOKEN is not configured",
			});
		if (!authorized(request.headers.get("authorization"), token)) {
			return json(401, { error: "missing or invalid upload token" });
		}
		if (!request.body) return json(400, { error: "empty body" });

		let text: string;
		try {
			const compressed = await readCapped(request.body, MAX_COMPRESSED_BYTES);
			const decompressed = new Blob([new Uint8Array(compressed)])
				.stream()
				.pipeThrough(new DecompressionStream("gzip"));
			text = new TextDecoder().decode(
				await readCapped(decompressed, MAX_DECOMPRESSED_BYTES),
			);
		} catch (error) {
			if (error instanceof TooLarge)
				return json(413, { error: "upload too large" });
			return json(400, { error: "body must be gzip-compressed JSON" });
		}

		let value: unknown;
		try {
			value = JSON.parse(text);
		} catch {
			return json(400, { error: "body is not valid JSON" });
		}
		const parsed = schema.safeParse(value);
		if (!parsed.success) {
			return json(400, {
				error: "invalid file",
				problems: parsed.error.issues
					.slice(0, 50)
					.map(
						(issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`,
					),
			});
		}

		try {
			return json(201, { id: await save(deps.db(), parsed.data) });
		} catch (error) {
			if (error instanceof DuplicateUploadError)
				return json(409, { error: error.message });
			console.error("upload failed", error);
			return json(500, { error: "upload failed" });
		}
	};
}

/** Request-time configuration for the route handlers. */
export const fromEnvironment = (db: () => Db): Deps => ({
	token: () => process.env.UPLOAD_TOKEN,
	db,
});
