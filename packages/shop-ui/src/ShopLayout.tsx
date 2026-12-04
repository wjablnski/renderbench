import Link from "next/link";
import type { ReactNode } from "react";
import { CartCounter } from "./CartControls.tsx";
import styles from "./shop.module.css";

export function ShopLayout({ children }: { children: ReactNode }) {
	return (
		<div className={styles.layout}>
			<header className={styles.header}>
				<Link href="/" className={styles.brand}>
					renderbench shop
				</Link>
				<nav aria-label="Cart">
					<Link href="/cart" className={styles.cartLink}>
						Cart <CartCounter />
					</Link>
				</nav>
			</header>
			<main>{children}</main>
		</div>
	);
}
