// Runs a command while the mock API is up, so `next build` can prerender pages (design ADR-005).
// Usage: node with-mock-api.ts <command...>  — the arguments are joined and run by the shell.
import { spawn } from "node:child_process";
import type { AddressInfo } from "node:net";
import { createServer } from "./server.ts";

const command = process.argv.slice(2).join(" ");
if (!command) {
	console.error("usage: with-mock-api <command...>");
	process.exit(2);
}

const server = createServer();
// A free port, so parallel builds never clash.
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address() as AddressInfo;

// Async spawn: the server must keep answering while the command runs.
const child = spawn(command, {
	stdio: "inherit",
	shell: true,
	env: { ...process.env, MOCK_API_URL: `http://127.0.0.1:${port}` },
});
const code = await new Promise<number>((resolve) => {
	child.on("close", (exitCode) => resolve(exitCode ?? 1));
});
server.close();
process.exit(code);
