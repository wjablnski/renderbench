import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	transpilePackages: ["@renderbench/shop-ui"],
	// The optimiser is not under study and its cache would add noise (design ADR-004).
	images: { unoptimized: true },
};

export default nextConfig;
