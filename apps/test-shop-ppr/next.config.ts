import type { NextConfig } from "next";

// Identical to the test-shop config except for Cache Components, which is app-wide in Next.js 16
// and incompatible with the other strategies' segment config (design ADR-001).
const nextConfig: NextConfig = {
	transpilePackages: ["@renderbench/shop-ui"],
	// The optimiser is not under study and its cache would add noise (design ADR-004).
	images: { unoptimized: true },
	cacheComponents: true,
	partialPrefetching: true,
};

export default nextConfig;
