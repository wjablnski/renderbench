import {
	DetailsWithStreamedOffer,
	getOffer,
	productParams,
	started,
} from "@renderbench/shop-ui";
import { cachedProduct } from "../../catalog.ts";

export const generateStaticParams = productParams;

export default async function Page({
	params,
}: PageProps<"/ppr/products/[id]">) {
	const id = Number((await params).id);
	const offer = started(getOffer(id));
	return (
		<DetailsWithStreamedOffer product={await cachedProduct(id)} offer={offer} />
	);
}
