import { CsrProductView, productParams } from "@renderbench/shop-ui";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = productParams;

export default async function Page({
	params,
}: PageProps<"/csr/products/[id]">) {
	return <CsrProductView id={Number((await params).id)} />;
}
