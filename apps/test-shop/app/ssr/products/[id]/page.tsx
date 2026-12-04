import { ServerProductView } from "@renderbench/shop-ui";

export const dynamic = "force-dynamic";

export default async function Page({
	params,
}: PageProps<"/ssr/products/[id]">) {
	const id = Number((await params).id);
	return <ServerProductView id={id} init={{ cache: "no-store" }} />;
}
