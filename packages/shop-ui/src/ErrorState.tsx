import styles from "./shop.module.css";

export function ErrorState() {
	return (
		<div role="alert" className={styles.error}>
			<h2>Something went wrong</h2>
			<p>The product data could not be loaded. Please try again.</p>
		</div>
	);
}
