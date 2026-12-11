// Host launcher for `pnpm bench <experiment file> [--resume <partial>] [--strict]` (REQ-ENV-002)
// `pnpm bench check` (REQ-CLI-002) and `pnpm bench build-stats` (REQ-BLD-001).
// Runs on the host because only the host sees git and every container's limits (ADR-005).
import { spawnSync } from "node:child_process";
import os from "node:os";
import { join, relative, resolve } from "node:path";
import type { HostEnvironment } from "@renderbench/core";

const root = join(import.meta.dirname, "../../..");

function output(command: string, args: string[]): string {
	const result = spawnSync(command, args, { cwd: root, encoding: "utf8" });
	if (result.status !== 0) {
		throw new Error(`${command} ${args.join(" ")} failed:\n${result.stderr}`);
	}
	return result.stdout.trim();
}

function step(args: string[], env?: NodeJS.ProcessEnv): number {
	const result = spawnSync(
		"docker",
		["compose", "--profile", "runner", ...args],
		{
			cwd: root,
			stdio: "inherit",
			env: env ?? process.env,
		},
	);
	return result.status ?? 1;
}

/** Repository-relative path with forward slashes: the same path inside the runner image. */
const inImage = (path: string) =>
	relative(root, resolve(path)).replaceAll("\\", "/");

function hostEnvironment(): HostEnvironment {
	const info = JSON.parse(
		output("docker", ["info", "--format", "{{json .}}"]),
	) as {
		NCPU: number;
		MemTotal: number;
		KernelVersion: string;
	};
	const compose = JSON.parse(
		output("docker", [
			"compose",
			"--profile",
			"runner",
			"config",
			"--format",
			"json",
		]),
	) as {
		name: string;
		services: Record<string, { cpuset?: string; mem_limit?: string | number }>;
	};
	const containers: HostEnvironment["containers"] = {};
	for (const [service, config] of Object.entries(compose.services)) {
		containers[service] = {
			image: output("docker", [
				"image",
				"inspect",
				"--format",
				"{{.Id}}",
				`${compose.name}-${service}`,
			]),
			cpuset: config.cpuset ?? "",
			memoryBytes: Number(config.mem_limit ?? 0),
		};
	}
	return {
		commit: output("git", ["rev-parse", "HEAD"]),
		dirty: output("git", ["status", "--porcelain"]) !== "",
		docker: {
			version: output("docker", ["version", "--format", "{{.Server.Version}}"]),
			cpus: info.NCPU,
			memoryBytes: info.MemTotal,
			kernel: info.KernelVersion,
		},
		containers,
		host: {
			cpuModel: os.cpus()[0]?.model ?? "unknown",
			logicalCores: os.availableParallelism(),
			memoryBytes: os.totalmem(),
			os: `${os.type()} ${os.release()} ${os.arch()}`,
		},
	};
}

function main(argv: string[]): number {
	const [file, ...rest] = argv;
	if (file === undefined) {
		console.error(
			"usage: pnpm bench <experiment file> [--resume <partial file>] [--strict]",
		);
		return 1;
	}
	const passThrough = rest.map((arg, i) =>
		rest[i - 1] === "--resume" ? inImage(arg) : arg,
	);
	if (file !== "check" && output("git", ["status", "--porcelain"]) !== "") {
		// REQ-RES-004: allowed, but recorded and flagged.
		console.warn(
			"warning: the working tree has uncommitted changes; the result records dirty: true",
		);
	}
	if (step(["build"]) !== 0) return 1;
	// Only the servers: the runner is started by `run` below.
	const servers = ["mock-api", "test-shop", "test-shop-ppr"];
	if (step(["up", "--detach", "--wait", ...servers]) !== 0) return 1;
	try {
		if (file === "check") return step(["run", "--rm", "runner", "check"]);
		if (file === "build-stats") {
			// Each shop's client module ids → paths, read from its own build inside its container (005 design).
			const modules = Object.fromEntries(
				["test-shop", "test-shop-ppr"].map((service) => [
					service,
					JSON.parse(
						output("docker", [
							"compose",
							"exec",
							"-T",
							service,
							"node",
							"/app/packages/cli/src/build-stats/client-modules.ts",
							".next",
						]),
					),
				]),
			);
			return step(
				[
					"run",
					"--rm",
					"--env",
					"RB_ENVIRONMENT",
					"--env",
					"RB_CLIENT_MODULES",
					"runner",
					"build-stats",
				],
				{
					...process.env,
					RB_ENVIRONMENT: JSON.stringify(hostEnvironment()),
					RB_CLIENT_MODULES: JSON.stringify(modules),
				},
			);
		}
		const environment = JSON.stringify(hostEnvironment());
		return step(
			[
				"run",
				"--rm",
				"--env",
				"RB_ENVIRONMENT",
				"runner",
				"run",
				inImage(file),
				...passThrough,
			],
			{ ...process.env, RB_ENVIRONMENT: environment },
		);
	} finally {
		// A fresh stack per run: servers always start cold, and warm-up rounds handle that.
		step(["down"]);
	}
}

process.exitCode = main(process.argv.slice(2));
