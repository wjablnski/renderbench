"use client";

import { useSyncExternalStore } from "react";
import { addToCart, cartCount, cartTotal, useCart } from "./cart.ts";
import { formatPrice } from "./format.ts";
import styles from "./shop.module.css";

export function CartCounter() {
	const count = cartCount(useCart());
	// Fixed width: the count changes after hydration without shifting the layout.
	return <span className={styles.counter}>({count})</span>;
}

export function AddToCartButton({
	id,
	name,
	priceCents,
	disabled,
}: {
	id: number;
	name: string;
	priceCents: number;
	disabled: boolean;
}) {
	return (
		<button
			type="button"
			className={styles.button}
			disabled={disabled}
			onClick={() => addToCart({ id, name, priceCents })}
		>
			Add to cart
		</button>
	);
}

const noopSubscribe = () => () => {};

export function CartView() {
	const items = useCart();
	const hydrated = useSyncExternalStore(
		noopSubscribe,
		() => true,
		() => false,
	);
	if (!hydrated) return <p role="status">Loading cart…</p>;
	if (items.length === 0) return <p>Your cart is empty.</p>;
	return (
		<table className={styles.cartTable}>
			<thead>
				<tr>
					<th scope="col">Product</th>
					<th scope="col">Quantity</th>
					<th scope="col">Subtotal</th>
				</tr>
			</thead>
			<tbody>
				{items.map((item) => (
					<tr key={item.id}>
						<td>{item.name}</td>
						<td>{item.quantity}</td>
						<td>{formatPrice(item.priceCents * item.quantity)}</td>
					</tr>
				))}
			</tbody>
			<tfoot>
				<tr>
					<th scope="row" colSpan={2}>
						Total
					</th>
					<td>{formatPrice(cartTotal(items))}</td>
				</tr>
			</tfoot>
		</table>
	);
}
