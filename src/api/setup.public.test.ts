import { describe, expect, it } from "bun:test";
import { resolveSavedModelConfig } from "./setup.public";

describe("effective saved model settings", () => {
	it("merges saved fields with operator defaults", () => {
		Bun.env.OLLAMA_MODEL = "default-model";
		Bun.env.OLLAMA_ENDPOINT = "https://model.example.test";
		delete Bun.env.OLLAMA_API_KEY;
		expect(resolveSavedModelConfig({ model: "saved-model" })).toMatchObject({
			model: "saved-model",
			host: "https://model.example.test",
		});
		expect(
			resolveSavedModelConfig({ host: "http://localhost:11434" }),
		).toMatchObject({
			model: "default-model",
			host: "http://localhost:11434",
		});
	});

	it("does not send an environment API key to a different saved endpoint", () => {
		Bun.env.OLLAMA_MODEL = "default-model";
		Bun.env.OLLAMA_ENDPOINT = "https://model.example.test";
		Bun.env.OLLAMA_API_KEY = "fixture-key";
		expect(() =>
			resolveSavedModelConfig({ host: "https://other.example.test" }),
		).toThrow("environment API key");
		expect(
			resolveSavedModelConfig({ host: "https://model.example.test/" }).apiKey,
		).toBe("fixture-key");
	});
});
