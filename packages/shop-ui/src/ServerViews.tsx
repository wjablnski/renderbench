import { getOffer, getPageOffers, getProduct, getProductPage } from "./api.ts";
import { ListHeading } from "./ListHeading.tsx";
import { OfferView } from "./OfferView.tsx";
import { Pagination } from "./Pagination.tsx";
import { Price } from "./Price.tsx";
import { ProductDetails } from "./ProductDetails.tsx";
import { ProductGrid } from "./ProductGrid.tsx";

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
	const offerById = new Map(offers.map((offer) => [offer.productId, offer]));
	return (
		<>
			<ListHeading page={page} />
			<ProductGrid
				prefix={prefix}
				products={catalog.products}
				price={(product) => {
					const offer = offerById.get(product.id);
					return offer && <Price offer={offer} />;
				}}
			/>
			<Pagination prefix={prefix} page={page} pageCount={catalog.pageCount} />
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
		<ProductDetails product={product} offer={<OfferView offer={offer} />} />
	);
}
