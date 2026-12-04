import type { CatalogProduct, Offer } from "@renderbench/core";
import { AddToCartButton } from "./CartControls.tsx";
import { formatPrice } from "./format.ts";
import styles from "./shop.module.css";

/** Price, stock and the add-to-cart button arrive together, so every strategy shows them at the same moment. */
export function OfferView({
	product,
	offer,
}: {
	product: CatalogProduct;
	offer: Offer;
}) {
	return (
		<div className={styles.offer}>
			<span className={styles.price}>{formatPrice(offer.priceCents)}</span>
			<span className={styles.stock}>
				{offer.stock > 0 ? `${offer.stock} in stock` : "Out of stock"}
			</span>
			<AddToCartButton
				id={product.id}
				name={product.name}
				priceCents={offer.priceCents}
				disabled={offer.stock === 0}
			/>
		</div>
	);
}
