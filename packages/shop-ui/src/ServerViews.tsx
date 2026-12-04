import { getOffer, getPageOffers, getProduct, getProductPage } from "./api.ts";
import { ListContent } from "./ListContent.tsx";
import { ListHeading } from "./ListHeading.tsx";
import { OfferView } from "./OfferView.tsx";
import { ProductDetails } from "./ProductDetails.tsx";

// Views for strategies that render everything on the server in one pass (SSR, SSG, ISR).
// They differ only in `init`, which carries the strategy's caching options.

export async function ServerListView({
	prefix,
	page,
	init,
}: {
	prefix: string;
	page: number;
	init: RequestInit;
}) {
	// Parallel requests: every strategy waits one latency, not two (design ADR-002).
	const [catalog, offers] = await Promise.all([
		getProductPage(page, init),
		getPageOffers(page, init),
	]);
	return (
		<>
			<ListHeading page={page} />
			<ListContent prefix={prefix} catalog={catalog} offers={offers} />
		</>
	);
}

export async function ServerProductView({
	id,
	init,
}: {
	id: number;
	init: RequestInit;
}) {
	const [product, offer] = await Promise.all([
		getProduct(id, init),
		getOffer(id, init),
	]);
	return (
		<ProductDetails
			product={product}
			offer={<OfferView product={product} offer={offer} />}
		/>
	);
}
