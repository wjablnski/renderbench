import styles from "./shop.module.css";

// Skeletons match the loaded content's boxes, so swapping them in causes no layout shift.
// CSR, RSC streaming and PPR all use these same components (REQ-SHOP-003).
// `data-skeleton` lets the runner detect that all content has loaded (003 design, content-ready).

export function PriceSkeleton() {
	return (
		<span
			data-skeleton
			className={`${styles.skeleton} ${styles.priceSkeleton}`}
		/>
	);
}

export function OfferSkeleton() {
	return (
		<div data-skeleton className={styles.offer}>
			<span className={`${styles.skeleton} ${styles.priceSkeleton}`} />
			<span className={`${styles.skeleton} ${styles.buttonSkeleton}`} />
		</div>
	);
}

// ponytail: always 24 placeholders, so the last list page (4 products) shifts layout when loaded; size it from the page number if that page is ever measured.
export function GridSkeleton() {
	return (
		<div data-skeleton role="status" aria-label="Loading products">
			<ul className={styles.grid}>
				{Array.from({ length: 24 }, (_, i) => (
					<li key={i} className={styles.card}>
						<span className={`${styles.skeleton} ${styles.imageSkeleton}`} />
						<span className={`${styles.skeleton} ${styles.lineSkeleton}`} />
						<span className={styles.cardPrice}>
							<PriceSkeleton />
						</span>
					</li>
				))}
			</ul>
		</div>
	);
}

export function DetailsSkeleton() {
	return (
		<div
			data-skeleton
			role="status"
			aria-label="Loading product"
			className={styles.details}
		>
			<span className={`${styles.skeleton} ${styles.imageSkeleton}`} />
			<div>
				<span className={`${styles.skeleton} ${styles.titleSkeleton}`} />
				<span className={`${styles.skeleton} ${styles.textSkeleton}`} />
				<OfferSkeleton />
			</div>
		</div>
	);
}
