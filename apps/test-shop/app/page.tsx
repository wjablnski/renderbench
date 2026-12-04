import Link from "next/link";

const STRATEGIES = [
	["/csr", "Client-side rendering (CSR)"],
	["/ssr", "Server-side rendering (SSR)"],
	["/ssg", "Static site generation (SSG)"],
	["/isr", "Incremental static regeneration (ISR)"],
	["/rsc-streaming", "React Server Components with streaming"],
] as const;

export default function Home() {
	return (
		<>
			<h1>renderbench test shop</h1>
			<p>The same shop, rendered with each strategy:</p>
			<ul>
				{STRATEGIES.map(([href, label]) => (
					<li key={href}>
						<Link href={href}>{label}</Link>
					</li>
				))}
				<li>Partial prerendering (PPR) — separate app, port 3001, path /ppr</li>
			</ul>
		</>
	);
}
