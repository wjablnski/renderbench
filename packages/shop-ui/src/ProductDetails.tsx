import type { CatalogProduct } from "@renderbench/core";
import type { ReactNode } from "react";
import styles from "./shop.module.css";

/** `offer` and `action` are slots: each strategy decides how the live data gets there. */
export function ProductDetails({
	product,
	offer,
	action,
}: {
	product: CatalogProduct;
	offer: ReactNode;
	action?: ReactNode;
}) {
	return (
		<article className={styles.details}>
			<div />
			<div>
				<h1 className={styles.title}>{product.name}</h1>
				<p className={styles.description}>{product.description}</p>
				{offer}
				{action}
			</div>
		</article>
	);
}
