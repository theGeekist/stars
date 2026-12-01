import { describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { explicitOperationFailure } from "./operation-result";
import {
	OPERATION_NAMES,
	cancelResearchOperation,
	getResearchOperation,
	listResearchOperations,
	startResearchOperation,
	type OperationJob,
	operationRequiresSharedLock,
	validateOperationInput,
} from "./research-operations";

describe("research MCP operation validation", () => {
	it("covers every existing public dispatcher operation plus topic enrichment", () => {
		expect(OPERATION_NAMES).toEqual([
			"stars:lists",
			"stars:createList",
			"stars:listRepos",
			"stars:stars",
			"stars:unlisted",
			"ingest:all",
			"ingest:lists",
			"ingest:unlisted",
			"summaries:all",
			"summaries:one",
			"ranking:all",
			"ranking:one",
			"topics:enrich",
			"setup:prompts",
			"setup:promptsState",
			"setup:updatePrompts",
			"setup:modelConfig",
			"setup:writeModelConfig",
			"setup:testModelConnectivity",
		]);
	});

	it("defaults summaries and scoring to dry-run and bounds batch sizes", () => {
		expect(validateOperationInput("summaries:all", {})).toEqual({
			operation: "summaries:all",
			args: { limit: 50, dry: true, resummarise: false },
		});
		expect(
			validateOperationInput("ranking:all", { limit: 100, dryRun: false }),
		).toEqual({
			operation: "ranking:all",
			args: { limit: 100, dry: false },
		});
	});

	it("queues only operations that write shared Stars state", () => {
		expect(operationRequiresSharedLock("ingest:all", {})).toBe(true);
		expect(operationRequiresSharedLock("topics:enrich", {})).toBe(true);
		expect(
			operationRequiresSharedLock("setup:writeModelConfig", { model: "local" }),
		).toBe(true);
		expect(operationRequiresSharedLock("summaries:all", { dry: true })).toBe(
			false,
		);
		expect(operationRequiresSharedLock("summaries:all", { dry: false })).toBe(
			true,
		);
		expect(operationRequiresSharedLock("ranking:one", { dry: true })).toBe(
			false,
		);
		expect(operationRequiresSharedLock("ranking:one", { dry: false })).toBe(
			true,
		);
		expect(operationRequiresSharedLock("stars:lists", {})).toBe(false);
	});

	it("requires a repository selector for single-repository actions", () => {
		expect(() => validateOperationInput("summaries:one", {})).toThrow(
			"selector",
		);
		expect(
			validateOperationInput("ranking:one", {
				selector: "spotDL/spotify-downloader",
			}),
		).toEqual({
			operation: "ranking:one",
			args: { selector: "spotDL/spotify-downloader", dry: true },
		});
	});

	it("rejects arbitrary options, paths, credentials, invalid limits, and unknown operations", () => {
		expect(() =>
			validateOperationInput("ingest:all", { db: "/tmp/db" }),
		).toThrow("Unknown operation argument");
		expect(() =>
			validateOperationInput("stars:lists", { GITHUB_TOKEN: "secret" }),
		).toThrow("Unknown operation argument");
		expect(() =>
			validateOperationInput("summaries:all", { limit: 101 }),
		).toThrow("limit");
		expect(() => validateOperationInput("stars:execute", {})).toThrow(
			"Unknown Stars operation",
		);
	});

	it("validates fixed model configuration without accepting embedded credentials", () => {
		expect(
			validateOperationInput("setup:writeModelConfig", {
				model: "qwen2.5:0.5b",
				host: "http://127.0.0.1:11434",
			}),
		).toEqual({
			operation: "setup:writeModelConfig",
			args: { model: "qwen2.5:0.5b", host: "http://127.0.0.1:11434" },
		});
		expect(() =>
			validateOperationInput("setup:writeModelConfig", {
				host: "https://user:password@example.com",
			}),
		).toThrow("embedded credentials");
		expect(() =>
			validateOperationInput("setup:writeModelConfig", {
				host: "file:///etc/passwd",
			}),
		).toThrow("HTTP or HTTPS");
		expect(() => validateOperationInput("setup:writeModelConfig", {})).toThrow(
			"Provide model or host",
		);
		expect(
			validateOperationInput("setup:writeModelConfig", { clear: true }),
		).toEqual({
			operation: "setup:writeModelConfig",
			args: { clear: true },
		});
	});
});

describe("research operation lifecycle", () => {
	it("accepts an empty optional description without weakening name or length validation", () => {
		expect(
			validateOperationInput("stars:createList", {
				name: "Research",
				description: "",
			}).args,
		).toEqual({ name: "Research", isPrivate: true });
		expect(() =>
			validateOperationInput("stars:createList", { name: "" }),
		).toThrow();
		expect(() =>
			validateOperationInput("stars:createList", {
				name: "Research",
				description: "a".repeat(501),
			}),
		).toThrow();
	});

	it("distinguishes explicit failures from partial batch outcomes", () => {
		expect(
			explicitOperationFailure({ ok: false, reason: "cannot write" }),
		).toBe("cannot write");
		expect(explicitOperationFailure({ ok: false })).toBe(
			"Operation reported failure.",
		);
		expect(explicitOperationFailure({ ok: true })).toBeUndefined();
		expect(
			explicitOperationFailure({ stats: { failed: 2, succeeded: 3 } }),
		).toBeUndefined();
	});

	it.skipIf(!Bun.which("flock"))(
		"bounds queued workers, retains active jobs, and releases the lock on failure",
		async () => {
			const dir = mkdtempSync(join(tmpdir(), "stars-operation-test-"));
			const lockPath = join(dir, "run.lock");
			const runnerPath = join(dir, "runner.ts");
			const options = { lockPath, runnerPath };
			const workers: OperationJob[] = [];
			const terminal = async (job: OperationJob) => {
				for (let i = 0; i < 500; i++) {
					if (
						job.finishedAt &&
						["succeeded", "failed", "cancelled"].includes(job.state)
					)
						return;
					await Bun.sleep(10);
				}
				throw new Error("Worker did not reach a terminal state");
			};
			writeFileSync(
				runnerPath,
				`
			const args = await new Response(Bun.stdin.stream()).json();
			console.error("STARS_OPERATION_STARTED");
			if (args.fail) {
				console.error("intentional fixture failure");
				process.exitCode = 1;
			}
			console.log(JSON.stringify({ ok: !args.fail }));
		`,
			);
			const holder = Bun.spawn(
				[
					"flock",
					"--no-fork",
					lockPath,
					process.execPath,
					"-e",
					"console.log('locked'); await Bun.sleep(60000)",
				],
				{ stdout: "pipe", stderr: "pipe" },
			);
			try {
				const reader = holder.stdout.getReader();
				const readiness = await reader.read();
				expect(new TextDecoder().decode(readiness.value)).toContain("locked");
				reader.releaseLock();
				for (let i = 0; i < 8; i++) {
					workers.push(
						await startResearchOperation("ingest:all", { fail: true }, options),
					);
				}
				const oldest = workers[0];
				expect(oldest.state).toBe("queued");
				await expect(
					startResearchOperation("ingest:all", {}, options),
				).rejects.toThrow("eight-job limit");
				for (const job of workers.slice(1)) {
					expect(cancelResearchOperation(job.id)).toBe(true);
					expect(job.state).toBe("cancelling");
					await terminal(job);
					expect(job.state).toBe("cancelled");
				}
				for (let i = 0; i < 41; i++) {
					const job = await startResearchOperation("stars:lists", {}, options);
					workers.push(job);
					await terminal(job);
					expect(job.state).toBe("succeeded");
				}
				expect(getResearchOperation(oldest.id)?.state).toBe("queued");
				expect(
					listResearchOperations().some((job) => job.id === oldest.id),
				).toBe(true);
				holder.kill("SIGTERM");
				await holder.exited;
				await terminal(oldest);
				expect(oldest.state).toBe("failed");
				expect(oldest.error).toContain("intentional fixture failure");
				const following = await startResearchOperation(
					"ingest:all",
					{},
					options,
				);
				workers.push(following);
				await terminal(following);
				expect(following.state).toBe("succeeded");
			} finally {
				if (holder.exitCode === null && holder.signalCode === null)
					holder.kill("SIGKILL");
				await holder.exited;
				for (const job of workers) {
					if (job.process.exitCode === null && job.process.signalCode === null)
						job.process.kill("SIGKILL");
					await job.process.exited;
				}
				rmSync(dir, { recursive: true, force: true });
			}
		},
		45_000,
	);
});
