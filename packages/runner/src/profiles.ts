import type { NetworkProfile } from "@renderbench/core";

/**
 * Chrome DevTools network presets (devtools-frontend `front_end/core/sdk/NetworkManager.ts`, commit 4c610cc3ec):
 * throughputs in bytes per second, latency in ms added from request sent to response headers.
 */
export const NETWORK_CONDITIONS = {
	none: null,
	"fast-4g": {
		downloadThroughput: (9_000_000 / 8) * 0.9,
		uploadThroughput: (1_500_000 / 8) * 0.9,
		latency: 60 * 2.75,
	},
	"slow-3g": {
		downloadThroughput: ((500 * 1000) / 8) * 0.8,
		uploadThroughput: ((500 * 1000) / 8) * 0.8,
		latency: 400 * 5,
	},
} as const satisfies Record<
	NetworkProfile,
	{
		downloadThroughput: number;
		uploadThroughput: number;
		latency: number;
	} | null
>;
