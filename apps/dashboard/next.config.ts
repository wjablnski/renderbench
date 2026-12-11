import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	// Workspace packages are TypeScript sources.
	transpilePackages: ["@renderbench/core", "@renderbench/db"],
};

export default nextConfig;
