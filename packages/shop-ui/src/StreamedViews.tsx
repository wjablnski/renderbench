import type { CatalogProduct, Offer, ProductListPage } from "@renderbench/core";
import { Suspense } from "react";
import { getOffer, getPageOffers, getProduct, getProductPage } from "./api.ts";
import { ListHeading } from "./ListHeading.tsx";
import {
	DetailsSkeleton,
	GridSkeleton,
	OfferSkeleton,
	PriceSkeleton,
} from "./LoadingState.tsx";
import { OfferView } from "./OfferView.tsx";
import { Pagination } from "./Pagination.tsx";
import { Price } from "./Price.tsx";
import { ProductDetails } from "./ProductDetails.tsx";
import { ProductGrid } from "./ProductGrid.tsx";

// Building blocks for strategies that stream (RSC streaming, PPR). Requests start in the page,
// in parallel, and are awaited inside <Suspense> boundaries, so the shell is sent first.

/**
 * Marks a promise as handled without changing it: if a sibling boundary fails first, a promise
 * that is never awaited would otherwise surface as an unhandled rejection.
 */
export function started<T>(promise: Promise<T>): Promise<T> {
	promise.catch(() => {});
	return promise;
}

async function StreamedPrice({
	offers,
	id,
}: {
	offers: Promise<Offer[]>;
	id: number;
}) {
	const offer = (await offers).find((o) => o.productId === id);
	return offer && <Price offer={offer} />;
}

async function StreamedOffer({
	product,
	offer,
}: {
	product: CatalogProduct;
	offer: Promise<Offer>;
}) {
	return <OfferView product={product} offer={await offer} />;
}

/** The list with catalog data already available; prices stream per card. */
export function ListWithStreamedPrices({
	prefix,
	catalog,
	offers,
}: {
	prefix: string;
	catalog: ProductListPage;
	offers: Promise<Offer[]>;
}) {
	return (
		<>
			<ProductGrid
				prefix={prefix}
				products={catalog.products}
				price={(product) => (
					<Suspense fallback={<PriceSkeleton />}>
						<StreamedPrice offers={offers} id={product.id} />
					</Suspense>
				)}
			/>
			<Pagination
				prefix={prefix}
				page={catalog.page}
				pageCount={catalog.pageCount}
			/>
		</>
	);
}

/** Product details with catalog data already available; the offer streams. */
export function DetailsWithStreamedOffer({
	product,
	offer,
}: {
	product: CatalogProduct;
	offer: Promise<Offer>;
}) {
	return (
		<ProductDetails
			product={product}
			offer={
				<Suspense fallback={<OfferSkeleton />}>
					<StreamedOffer product={product} offer={offer} />
				</Suspense>
			}
		/>
	);
}

async function StreamedList(props: {
	prefix: string;
	catalog: Promise<ProductListPage>;
	offers: Promise<Offer[]>;
}) {
	return <ListWithStreamedPrices {...props} catalog={await props.catalog} />;
}

async function StreamedDetails(props: {
	product: Promise<CatalogProduct>;
	offer: Promise<Offer>;
}) {
	return (
		<DetailsWithStreamedOffer
			product={await props.product}
			offer={props.offer}
		/>
	);
}

/** RSC streaming: both catalog and offers are fetched per request and streamed. */
export function StreamingListView({
	prefix,
	page,
	init,
}: {
	prefix: string;
	page: number;
	init: RequestInit;
}) {
	const catalog = started(getProductPage(page, init));
	const offers = started(getPageOffers(page, init));
	return (
		<>
			<ListHeading page={page} />
			<Suspense fallback={<GridSkeleton />}>
				<StreamedList prefix={prefix} catalog={catalog} offers={offers} />
			</Suspense>
		</>
	);
}

export function StreamingProductView({
	id,
	init,
}: {
	id: number;
	init: RequestInit;
}) {
	const product = started(getProduct(id, init));
	const offer = started(getOffer(id, init));
	return (
		<Suspense fallback={<DetailsSkeleton />}>
			<StreamedDetails product={product} offer={offer} />
		</Suspense>
	);
}
