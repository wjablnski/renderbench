import type { ReactNode } from "react";

export const metadata = {
	title: "renderbench",
	description:
		"Next.js rendering strategies compared: results of the renderbench measurement series.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
	return (
		<html lang="en">
			<body>{children}</body>
		</html>
	);
}
