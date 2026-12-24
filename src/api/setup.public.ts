import { randomUUID } from "node:crypto";
import {
	existsSync,
	readFileSync,
	renameSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { resolve } from "node:path";
import { generatePromptsYaml, testOllamaReady } from "@features/setup/service";
import { log } from "@lib/bootstrap";
import { checkPromptsState, getPromptsConfig } from "@lib/prompts";
import {
	resolveModelConfig,
	type ModelConfig as EffectiveModelConfig,
} from "./public.types";

// NOTE: location of persisted local model configuration
const MODEL_RC = resolve(process.cwd(), ".modelrc.json");

/** Minimal on-disk model configuration read from .modelrc.json */
export type ModelConfig = {
	model?: string;
	host?: string;
};

/** Return the current prompts configuration from prompts.yaml. */
export function getPrompts() {
	return getPromptsConfig();
}

/** Evaluate the current prompts directory state (missing, outdated, etc.). */
export function getPromptsState() {
	return checkPromptsState();
}

/** Generate or refresh prompts.yaml from the internal template. */
export async function updatePromptsFromTemplate(
	token: string,
	opts?: { forcePlaceholder?: boolean },
) {
	await generatePromptsYaml(token, undefined, opts);
	return { ok: true };
}

/** Read .modelrc.json if present; returns empty object on absence or parse failure. */
export function readModelConfig(): ModelConfig {
	if (!existsSync(MODEL_RC)) return {};
	try {
		const text = readFileSync(MODEL_RC, "utf-8");
		const value = JSON.parse(text) as ModelConfig | null;
		return {
			model: typeof value?.model === "string" ? value.model : undefined,
			host: typeof value?.host === "string" ? value.host : undefined,
		};
	} catch (_e) {
		log.warn("Failed to read .modelrc.json");
		return {};
	}
}

/** An environment API key is scoped to the operator-configured endpoint. */
export function validateSavedModelEndpoint(host?: string): void {
	if (!host) return;
	const endpoint = new URL(host);
	if (
		!["http:", "https:"].includes(endpoint.protocol) ||
		endpoint.username ||
		endpoint.password
	)
		throw new Error(
			"Saved model endpoint must be HTTP(S) without credentials.",
		);
	if (Bun.env.OLLAMA_API_KEY?.trim()) {
		const trusted = Bun.env.OLLAMA_ENDPOINT ?? Bun.env.OLLAMA_HOST;
		if (!trusted || new URL(trusted).href !== endpoint.href)
			throw new Error(
				"Saved model endpoint differs from the endpoint configured for the environment API key.",
			);
	}
}

/** Saved fields override environment defaults for MCP model operations. */
export function resolveSavedModelConfig(
	saved = readModelConfig(),
): EffectiveModelConfig {
	validateSavedModelEndpoint(saved.host);
	return resolveModelConfig({
		model: saved.model ?? Bun.env.OLLAMA_MODEL ?? "",
		host: saved.host,
	});
}

/** Persist model configuration to .modelrc.json (overwrites). */
export function writeModelConfig(cfg: ModelConfig) {
	const temporary = `${MODEL_RC}.${randomUUID()}.tmp`;
	try {
		validateSavedModelEndpoint(cfg.host);
		writeFileSync(temporary, JSON.stringify(cfg, null, 2), {
			encoding: "utf-8",
			mode: 0o600,
		});
		renameSync(temporary, MODEL_RC);
		return { ok: true };
	} catch (e) {
		try {
			rmSync(temporary, { force: true });
		} catch {
			/* Preserve original failure. */
		}
		return { ok: false, reason: e instanceof Error ? e.message : String(e) };
	}
}

/** Probe LLM connectivity / readiness (e.g., Ollama status). */
export async function testModelConnectivity() {
	try {
		return await testOllamaReady(resolveSavedModelConfig());
	} catch (error) {
		return {
			ok: false,
			reason: error instanceof Error ? error.message : String(error),
		};
	}
}

export default {
	getPrompts,
	getPromptsState,
	updatePromptsFromTemplate,
	readModelConfig,
	writeModelConfig,
	testModelConnectivity,
};
