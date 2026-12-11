/** Sets the mock API latency and confirms it took effect (REQ-RUN-007). */
export async function setLatency(
	apiUrl: string,
	latencyMs: number,
): Promise<void> {
	const response = await fetch(`${apiUrl}/__control`, {
		method: "PUT",
		body: JSON.stringify({ latencyMs }),
	});
	const body = (await response.json()) as { latencyMs?: unknown };
	if (!response.ok || body.latencyMs !== latencyMs) {
		throw new Error(
			`mock API did not accept latency ${latencyMs} ms: ${response.status} ${JSON.stringify(body)}`,
		);
	}
}
