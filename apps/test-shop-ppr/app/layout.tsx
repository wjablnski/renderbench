import { ShopLayout } from "@renderbench/shop-ui";
import type { Metadata } from "next";
import type { ReactNode } from "react";

// ponytail: layout, error and cart pages are copies of apps/test-shop; move them into shop-ui if they start to diverge.
export const metadata: Metadata = { title: "renderbench shop" };

export default function RootLayout({ children }: { children: ReactNode }) {
	return (
		<html lang="en">
			<body>
				<ShopLayout>{children}</ShopLayout>
			</body>
		</html>
	);
}
