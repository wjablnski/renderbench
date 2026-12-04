import { useSyncExternalStore } from "react";

export type CartItem = {
	id: number;
	name: string;
	priceCents: number;
	quantity: number;
};

/** Name and price are a snapshot taken when adding, so the cart page needs no API call. */
export function addItem(
	items: CartItem[],
	product: Omit<CartItem, "quantity">,
): CartItem[] {
	const existing = items.find((item) => item.id === product.id);
	if (!existing) return [...items, { ...product, quantity: 1 }];
	return items.map((item) =>
		item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item,
	);
}

export const cartCount = (items: CartItem[]) =>
	items.reduce((sum, item) => sum + item.quantity, 0);

export const cartTotal = (items: CartItem[]) =>
	items.reduce((sum, item) => sum + item.priceCents * item.quantity, 0);

/** localStorage is user-editable: anything that is not a list of items reads as an empty cart. */
export function parseCart(raw: string | null): CartItem[] {
	if (raw === null) return [];
	try {
		const value: unknown = JSON.parse(raw);
		return Array.isArray(value) && value.every(isCartItem) ? value : [];
	} catch {
		return [];
	}
}

function isCartItem(value: unknown): value is CartItem {
	if (typeof value !== "object" || value === null) return false;
	const item = value as Record<string, unknown>;
	return (
		Number.isInteger(item.id) &&
		typeof item.name === "string" &&
		Number.isInteger(item.priceCents) &&
		Number.isInteger(item.quantity) &&
		(item.quantity as number) > 0
	);
}

// --- Browser store (useSyncExternalStore needs a stable snapshot per stored value) ---

const STORAGE_KEY = "renderbench-cart";
const CHANGE_EVENT = "renderbench-cart-change";
const EMPTY: CartItem[] = [];
let snapshot: { raw: string | null; items: CartItem[] } = {
	raw: null,
	items: EMPTY,
};

function readCart(): CartItem[] {
	const raw = localStorage.getItem(STORAGE_KEY);
	if (raw !== snapshot.raw) snapshot = { raw, items: parseCart(raw) };
	return snapshot.items;
}

function subscribe(onChange: () => void): () => void {
	window.addEventListener("storage", onChange); // other tabs
	window.addEventListener(CHANGE_EVENT, onChange); // this tab
	return () => {
		window.removeEventListener("storage", onChange);
		window.removeEventListener(CHANGE_EVENT, onChange);
	};
}

export function addToCart(product: Omit<CartItem, "quantity">): void {
	localStorage.setItem(
		STORAGE_KEY,
		JSON.stringify(addItem(readCart(), product)),
	);
	window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** The server snapshot is an empty cart; the real one appears after hydration. */
export const useCart = () =>
	useSyncExternalStore(subscribe, readCart, () => EMPTY);
