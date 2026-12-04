/**
 * mulberry32: a tiny, well-known seeded PRNG returning floats in [0, 1).
 * Math.random cannot be seeded, and every generated input must be reproducible (constitution §2.4).
 */
export function mulberry32(seed: number): () => number {
	let a = seed;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
