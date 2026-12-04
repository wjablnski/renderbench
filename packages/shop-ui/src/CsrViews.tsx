"use client";

import type { CatalogProduct, Offer, ProductListPage } from "@renderbench/core";
import { useEffect, useState } from "react";
import { getOffer, getPageOffers, getProduct, getProductPage } from "./api.ts";
import { ErrorState } from "./ErrorState.tsx";
import { ListContent } from "./ListContent.tsx";
import { ListHeading } from "./ListHeading.tsx";
import { DetailsSkeleton, GridSkeleton } from "./LoadingState.tsx";
import { OfferView } from "./OfferView.tsx";
import { ProductDetails } from "./ProductDetails.tsx";

type Load<T> =
	| { status: "loading" }
	| { status: "error" }
	| { status: "ready"; data: T };

/** Fetches in the browser after hydration: the defining trait of CSR. */
function useBrowserData<T>(load: () => Promise<T>, key: number): Load<T> {
	const [state, setState] = useState<Load<T>>({ status: "loading" });
	useEffect(() => {
		let active = true;
		setState({ status: "loading" });
		load().then(
			(data) => active && setState({ status: "ready", data }),
			(error: unknown) => {
				console.error(error);
				if (active) setState({ status: "error" });
			},
		);
		return () => {
			active = false;
		};
	}, [key]);
	return state;
}

export function CsrListView({
	prefix,
	page,
}: {
	prefix: string;
	page: number;
}) {
	const state = useBrowserData<[ProductListPage, Offer[]]>(
		() => Promise.all([getProductPage(page), getPageOffers(page)]),
		page,
	);
	return (
		<>
			<ListHeading page={page} />
			{state.status === "loading" && <GridSkeleton />}
			{state.status === "error" && <ErrorState />}
			{state.status === "ready" && (
				<ListContent
					prefix={prefix}
					catalog={state.data[0]}
					offers={state.data[1]}
				/>
			)}
		</>
	);
}

export function CsrProductView({ id }: { id: number }) {
	const state = useBrowserData<[CatalogProduct, Offer]>(
		() => Promise.all([getProduct(id), getOffer(id)]),
		id,
	);
	if (state.status === "loading") return <DetailsSkeleton />;
	if (state.status === "error") return <ErrorState />;
	const [product, offer] = state.data;
	return (
		<ProductDetails
			product={product}
			offer={<OfferView product={product} offer={offer} />}
		/>
	);
}
