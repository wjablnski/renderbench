import { ServerListView } from "@renderbench/shop-ui";

export const dynamic = "force-dynamic";

export default async function Page({ params }: PageProps<"/ssr/page/[n]">) {
	const page = Number((await params).n);
	return (
		<ServerListView prefix="/ssr" page={page} init={{ cache: "no-store" }} />
	);
}
