import { ShopLayout } from "@renderbench/shop-ui";
import type { Metadata } from "next";
import type { ReactNode } from "react";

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
