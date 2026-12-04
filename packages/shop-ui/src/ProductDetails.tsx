import type { CatalogProduct } from "@renderbench/core";
import Image from "next/image";
import type { ReactNode } from "react";
import styles from "./shop.module.css";

/** `offer` is a slot: each strategy decides how the live data gets there. */
export function ProductDetails({
	product,
	offer,
}: {
	product: CatalogProduct;
	offer: ReactNode;
}) {
	return (
		<article className={styles.details}>
			{/* The LCP candidate: preloaded identically in every strategy. */}
			<Image
				src={product.image}
				alt={product.name}
				width={400}
				height={400}
				preload
				className={styles.image}
			/>
			<div>
				<h1 className={styles.title}>{product.name}</h1>
				<p className={styles.description}>{product.description}</p>
				{offer}
			</div>
		</article>
	);
}
