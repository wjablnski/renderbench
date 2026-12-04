import type { Offer, ProductListPage } from "@renderbench/core";
import { Pagination } from "./Pagination.tsx";
import { Price } from "./Price.tsx";
import { ProductGrid } from "./ProductGrid.tsx";

/** The loaded list for strategies that have catalog and offers at the same time (SSR, SSG, ISR, CSR). */
export function ListContent({
	prefix,
	catalog,
	offers,
}: {
	prefix: string;
	catalog: ProductListPage;
	offers: Offer[];
}) {
	const offerById = new Map(offers.map((offer) => [offer.productId, offer]));
	return (
		<>
			<ProductGrid
				prefix={prefix}
				products={catalog.products}
				price={(product) => {
					const offer = offerById.get(product.id);
					return offer && <Price offer={offer} />;
				}}
			/>
			<Pagination
				prefix={prefix}
				page={catalog.page}
				pageCount={catalog.pageCount}
			/>
		</>
	);
}
