import { productParams, ServerProductView } from "@renderbench/shop-ui";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = productParams;

export default async function Page({
	params,
}: PageProps<"/ssg/products/[id]">) {
	const id = Number((await params).id);
	return <ServerProductView id={id} init={{ cache: "force-cache" }} />;
}
