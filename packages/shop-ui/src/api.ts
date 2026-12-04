import type {
	CatalogProduct,
	Offer,
	OfferList,
	ProductListPage,
} from "@renderbench/core";

const DEFAULT_API_URL = "http://localhost:4000";

// Server and browser may reach the API under different hosts, e.g. inside Docker (REQ-SHOP-011).
// NEXT_PUBLIC_* is inlined at build time, so the browser URL is fixed per build.
function baseUrl(): string {
	const configured =
		typeof window === "undefined"
			? process.env.MOCK_API_URL
			: process.env.NEXT_PUBLIC_MOCK_API_URL;
	return configured ?? DEFAULT_API_URL;
}

// ponytail: an unknown id becomes an error page (500) in request-time strategies, while prerendered ones return 404; map API 404s to notFound() if unknown ids ever matter.
async function getJson<T>(path: string, init?: RequestInit): Promise<T> {
	const url = baseUrl() + path;
	let res: Response;
	try {
		res = await fetch(url, init);
	} catch (cause) {
		throw new Error(`Mock API request failed: ${url} (unreachable)`, { cause });
	}
	if (!res.ok)
		throw new Error(`Mock API request failed: ${url} (${res.status})`);
	return (await res.json()) as T;
}

export const getProductPage = (page: number, init?: RequestInit) =>
	getJson<ProductListPage>(`/products?page=${page}`, init);

export const getProduct = (id: number, init?: RequestInit) =>
	getJson<CatalogProduct>(`/products/${id}`, init);

export async function getPageOffers(
	page: number,
	init?: RequestInit,
): Promise<Offer[]> {
	return (await getJson<OfferList>(`/offers?page=${page}`, init)).offers;
}

export async function getOffer(id: number, init?: RequestInit): Promise<Offer> {
	const [offer] = (await getJson<OfferList>(`/offers?ids=${id}`, init)).offers;
	if (!offer) throw new Error(`Mock API returned no offer for product ${id}`);
	return offer;
}
