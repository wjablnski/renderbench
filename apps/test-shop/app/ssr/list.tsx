import {
	getPageOffers,
	getProductPage,
	ListHeading,
	Pagination,
	Price,
	ProductGrid,
} from "@renderbench/shop-ui";

const noStore = { cache: "no-store" } as const;

export async function SsrList({ page }: { page: number }) {
	const [catalog, offers] = await Promise.all([
		getProductPage(page, noStore),
		getPageOffers(page, noStore),
	]);
	const offerById = new Map(offers.map((offer) => [offer.productId, offer]));
	return (
		<>
			<ListHeading page={page} />
			<ProductGrid
				prefix="/ssr"
				products={catalog.products}
				price={(product) => {
					const offer = offerById.get(product.id);
					return offer && <Price offer={offer} />;
				}}
			/>
			<Pagination prefix="/ssr" page={page} pageCount={catalog.pageCount} />
		</>
	);
}
