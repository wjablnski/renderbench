// One-off generator for the committed product images (design ADR-004). Re-running must leave git clean.
// Usage: node scripts/generate-images.ts
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { mulberry32 } from "@renderbench/core";
import sharp from "sharp";

const SIZE = 400;
const COUNT = 100;
const outDir = join(import.meta.dirname, "../assets/products");
mkdirSync(outDir, { recursive: true });

for (let id = 1; id <= COUNT; id++) {
	const random = mulberry32(id);
	const base = [random() * 255, random() * 255, random() * 255];
	const pixels = Buffer.alloc(SIZE * SIZE * 3);
	for (let y = 0; y < SIZE; y++) {
		for (let x = 0; x < SIZE; x++) {
			const shade = ((x + y) / (2 * SIZE)) * 90; // diagonal gradient
			// Low-amplitude noise gives the file a photo-like weight instead of a flat, tiny one.
			const noise = (random() - 0.5) * 24;
			for (let c = 0; c < 3; c++) {
				const value = (base[c] as number) * 0.7 + shade + noise;
				pixels[(y * SIZE + x) * 3 + c] = Math.max(
					0,
					Math.min(255, Math.round(value)),
				);
			}
		}
	}
	await sharp(pixels, { raw: { width: SIZE, height: SIZE, channels: 3 } })
		.webp({ quality: 75 })
		.toFile(join(outDir, `${id}.webp`));
}
console.log(`generated ${COUNT} images in ${outDir}`);
