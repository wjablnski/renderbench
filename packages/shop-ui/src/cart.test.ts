import { describe, expect, test } from "vitest";
import {
	addItem,
	type CartItem,
	cartCount,
	cartTotal,
	parseCart,
} from "./cart.ts";

const lamp = { id: 1, name: "Lamp", priceCents: 1250 };
const mug = { id: 2, name: "Mug", priceCents: 499 };

test("adding a new product appends it with quantity 1", () => {
	expect(addItem([], lamp)).toEqual([{ ...lamp, quantity: 1 }]);
});

test("adding the same product again increments its quantity", () => {
	const items = addItem(addItem(addItem([], lamp), mug), lamp);
	expect(items).toEqual([
		{ ...lamp, quantity: 2 },
		{ ...mug, quantity: 1 },
	]);
});

test("count and total sum over quantities, in integer cents", () => {
	const items: CartItem[] = [
		{ ...lamp, quantity: 2 },
		{ ...mug, quantity: 3 },
	];
	expect(cartCount(items)).toBe(5);
	expect(cartTotal(items)).toBe(2 * 1250 + 3 * 499);
});

describe("parseCart", () => {
	test("round-trips a stored cart", () => {
		const items = addItem([], lamp);
		expect(parseCart(JSON.stringify(items))).toEqual(items);
	});

	test.each([
		null,
		"not json",
		"{}",
		"[1]",
		'[{"id":1,"name":"x","priceCents":1,"quantity":0}]',
		'[{"id":"1","name":"x","priceCents":1,"quantity":1}]',
	])("treats %s as an empty cart", (raw) => {
		expect(parseCart(raw)).toEqual([]);
	});
});
