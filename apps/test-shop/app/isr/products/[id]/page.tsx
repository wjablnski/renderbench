import { productParams, ServerProductView } from "@renderbench/shop-ui";

export const revalidate = 60;
export const dynamicParams = false;
export const generateStaticParams = productParams;

export default async function Page({
	params,
}: PageProps<"/isr/products/[id]">) {
	const id = Number((await params).id);
	return <ServerProductView id={id} init={{ next: { revalidate: 60 } }} />;
}
