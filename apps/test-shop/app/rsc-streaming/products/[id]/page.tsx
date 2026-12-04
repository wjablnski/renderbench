import { StreamingProductView } from "@renderbench/shop-ui";

export const dynamic = "force-dynamic";

export default async function Page({
	params,
}: PageProps<"/rsc-streaming/products/[id]">) {
	const id = Number((await params).id);
	return <StreamingProductView id={id} init={{ cache: "no-store" }} />;
}
