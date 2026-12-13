import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
	title: { default: "renderbench", template: "%s · renderbench" },
	description:
		"Next.js rendering strategies compared: results of the renderbench measurement series.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
	return (
		<html lang="en">
			<body>
				<a className="skip" href="#content">
					Skip to content
				</a>
				<header className="site-header">
					<nav aria-label="Main">
						<Link className="brand" href="/">
							renderbench
						</Link>
						<Link href="/">Experiments</Link>
						<Link href="/compare">Compare</Link>
						<Link href="/build">Build</Link>
						<Link href="/methodology">Methodology</Link>
					</nav>
				</header>
				<main id="content">{children}</main>
				<footer className="site-footer">
					Measured locally in Docker with Playwright and web-vitals; published
					read-only.{" "}
					<a href="https://github.com/wjablnski/renderbench">
						Source and methodology
					</a>
				</footer>
			</body>
		</html>
	);
}
