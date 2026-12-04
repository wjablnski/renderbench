import {
	getOffer,
	getProduct,
	OfferView,
	ProductDetails,
} from "@renderbench/shop-ui";

export const dynamic = "force-dynamic";

const noStore = { cache: "no-store" } as const;

export default async function Page({
	params,
}: PageProps<"/ssr/products/[id]">) {
	const id = Number((await params).id);
	const [product, offer] = await Promise.all([
		getProduct(id, noStore),
		getOffer(id, noStore),
	]);
	return (
		<ProductDetails product={product} offer={<OfferView offer={offer} />} />
	);
}
