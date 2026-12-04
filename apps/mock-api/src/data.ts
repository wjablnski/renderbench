import type { CatalogProduct, Offer } from "@renderbench/core";

export const PAGE_SIZE = 24;
const PRODUCT_COUNT = 100;
export const PAGE_COUNT = Math.ceil(PRODUCT_COUNT / PAGE_SIZE);
const SEED = 42;

// mulberry32: a tiny, well-known seeded PRNG; Math.random cannot be seeded.
function mulberry32(seed: number): () => number {
	let a = seed;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const ADJECTIVES = [
	"Amber",
	"Arctic",
	"Bold",
	"Bright",
	"Classic",
	"Cozy",
	"Crisp",
	"Dapper",
	"Electric",
	"Fresh",
	"Golden",
	"Handy",
	"Indigo",
	"Lunar",
	"Mellow",
	"Modern",
	"Nimble",
	"Rustic",
	"Silent",
	"Velvet",
];
const NOUNS = [
	"Backpack",
	"Blender",
	"Candle",
	"Chair",
	"Desk Lamp",
	"Headphones",
	"Kettle",
	"Mug",
	"Notebook",
	"Pillow",
	"Planter",
	"Scarf",
	"Speaker",
	"Sneakers",
	"Teapot",
	"Throw Blanket",
	"Umbrella",
	"Wallet",
	"Watch",
	"Water Bottle",
];
const WORDS = [
	"crafted",
	"durable",
	"everyday",
	"comfort",
	"design",
	"material",
	"quality",
	"simple",
	"travel",
	"home",
	"premium",
	"lightweight",
	"finish",
	"detail",
	"practical",
	"elegant",
	"reliable",
	"soft",
	"compact",
	"use",
];

const random = mulberry32(SEED);
const pick = <T>(items: readonly T[]): T =>
	items[Math.floor(random() * items.length)] as T;
const intBetween = (min: number, max: number) =>
	min + Math.floor(random() * (max - min + 1));

function sentence(): string {
	const words = Array.from({ length: 10 }, () => pick(WORDS)).join(" ");
	return `${words[0]?.toUpperCase()}${words.slice(1)}.`;
}

export const catalog: CatalogProduct[] = [];
export const offers: Offer[] = [];

for (let id = 1; id <= PRODUCT_COUNT; id++) {
	catalog.push({
		id,
		name: `${pick(ADJECTIVES)} ${pick(NOUNS)}`,
		description: [sentence(), sentence(), sentence()].join(" "),
		image: `/products/${id}.webp`,
	});
	offers.push({
		productId: id,
		priceCents: intBetween(500, 50_000),
		stock: intBetween(0, 50),
	});
}
