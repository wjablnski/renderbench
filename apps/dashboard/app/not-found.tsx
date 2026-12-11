import Link from "next/link";

export default function NotFound() {
	return (
		<>
			<h1>Not found</h1>
			<p className="lead">
				There is no such experiment.{" "}
				<Link href="/">Back to the experiments</Link>
			</p>
		</>
	);
}
