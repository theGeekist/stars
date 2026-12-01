/** Explicit operation failures are distinct from partial batch outcomes. */
export function explicitOperationFailure(result: unknown): string | undefined {
	if (!result || typeof result !== "object" || Array.isArray(result))
		return undefined;
	const record = result as Record<string, unknown>;
	if (record.ok !== false) return undefined;
	return typeof record.reason === "string" && record.reason.trim()
		? record.reason
		: "Operation reported failure.";
}
