// Copies the committed product images into the calling app's public/ folder (design ADR-004).
// Usage (from an app directory): node ../../packages/shop-ui/scripts/copy-images.ts
import { cpSync } from "node:fs";
import { join } from "node:path";

cpSync(join(import.meta.dirname, "../assets/products"), "public/products", {
	recursive: true,
});
