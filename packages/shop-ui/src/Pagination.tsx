import Link from "next/link";
import styles from "./shop.module.css";

export const listHref = (prefix: string, page: number) =>
	page === 1 ? prefix : `${prefix}/page/${page}`;

export function Pagination({
	prefix,
	page,
	pageCount,
}: {
	prefix: string;
	page: number;
	pageCount: number;
}) {
	return (
		<nav aria-label="Pagination" className={styles.pagination}>
			{Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
				<Link
					key={n}
					href={listHref(prefix, n)}
					aria-current={n === page ? "page" : undefined}
					className={styles.pageLink}
				>
					{n}
				</Link>
			))}
		</nav>
	);
}
