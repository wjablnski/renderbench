// Prints `{ "<module id>": "<module path>" }` for the client modules of a Next.js production build (feature 005).
// Usage (inside a shop container): node packages/cli/src/build-stats/client-modules.ts apps/test-shop/.next
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";

/** Evaluates one `page_client-reference-manifest.js` (our own build output) in a sandbox; returns module id → path. */
export function readManifest(source: string): Record<string, string> {
	const sandbox: Record<string, unknown> = {};
	sandbox.globalThis = sandbox;
	sandbox.self = sandbox;
	runInNewContext(source, sandbox, { timeout: 1000 });
	const manifest = sandbox.__RSC_MANIFEST as
		| Record<string, { clientModules?: Record<string, { id?: unknown }> }>
		| undefined;
	if (!manifest) throw new Error("not a client reference manifest");
	const ids: Record<string, string> = {};
	for (const entry of Object.values(manifest)) {
		for (const [path, module] of Object.entries(entry.clientModules ?? {})) {
			ids[String(module.id)] = path;
		}
	}
	return ids;
}

export function clientModules(nextDir: string): Record<string, string> {
	const app = join(nextDir, "server", "app");
	const ids: Record<string, string> = {};
	for (const file of readdirSync(app, { recursive: true, encoding: "utf8" })) {
		if (file.endsWith("page_client-reference-manifest.js")) {
			Object.assign(ids, readManifest(readFileSync(join(app, file), "utf8")));
		}
	}
	return ids;
}

if (import.meta.main) {
	const [nextDir] = process.argv.slice(2);
	if (nextDir === undefined) {
		console.error("usage: client-modules.ts <.next directory>");
		process.exitCode = 1;
	} else {
		console.log(JSON.stringify(clientModules(nextDir)));
	}
}
