import { getProduct, getProductPage } from "@renderbench/shop-ui";
import { cacheLife } from "next/cache";

// Catalog data is cached, so it is part of the prerendered static shell.
// Offer data is fetched uncached inside <Suspense> and streams per request.

export async function cachedProductPage(page: number) {
	"use cache";
	cacheLife("max");
	return getProductPage(page);
}

export async function cachedProduct(id: number) {
	"use cache";
	cacheLife("max");
	return getProduct(id);
}
