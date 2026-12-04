import { CartView } from "@renderbench/shop-ui";

// The cart is browser state (localStorage), identical in every strategy and not measured.
export default function Page() {
	return (
		<>
			<h1>Cart</h1>
			<CartView />
		</>
	);
}
