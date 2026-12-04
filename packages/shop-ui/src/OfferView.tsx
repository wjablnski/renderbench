import type { Offer } from "@renderbench/core";
import { formatPrice } from "./format.ts";
import styles from "./shop.module.css";

export function OfferView({ offer }: { offer: Offer }) {
	return (
		<div className={styles.offer}>
			<span className={styles.price}>{formatPrice(offer.priceCents)}</span>
			<span className={styles.stock}>
				{offer.stock > 0 ? `${offer.stock} in stock` : "Out of stock"}
			</span>
		</div>
	);
}
