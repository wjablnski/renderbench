import type { CatalogProduct } from "@renderbench/core";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./shop.module.css";

// The grid has a fixed 4 columns, so "first row" means the same 4 images at every viewport.
const EAGER_IMAGES = 4;

/** `price` is a slot: each strategy decides how a product's live price gets there. */
export function ProductGrid({
	prefix,
	products,
	price,
}: {
	prefix: string;
	products: CatalogProduct[];
	price: (product: CatalogProduct) => ReactNode;
}) {
	return (
		<ul className={styles.grid}>
			{products.map((product, index) => (
				<li key={product.id} className={styles.card}>
					<Link
						href={`${prefix}/products/${product.id}`}
						className={styles.cardLink}
					>
						<Image
							src={product.image}
							alt={product.name}
							width={400}
							height={400}
							loading={index < EAGER_IMAGES ? "eager" : "lazy"}
							className={styles.image}
						/>
						<span className={styles.cardName}>{product.name}</span>
					</Link>
					<div className={styles.cardPrice}>{price(product)}</div>
				</li>
			))}
		</ul>
	);
}
