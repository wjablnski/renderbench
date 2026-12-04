import styles from "./shop.module.css";

export function ListHeading({ page }: { page: number }) {
	return <h1 className={styles.title}>Products — page {page}</h1>;
}
