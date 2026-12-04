import { getProductPage } from "./api.ts";

// generateStaticParams helpers for the prerendered strategies. Page 1 is the prefix route itself.

export async function listPageParams(): Promise<{ n: string }[]> {
	const { pageCount } = await getProductPage(1);
	return Array.from({ length: pageCount - 1 }, (_, i) => ({
		n: String(i + 2),
	}));
}

export async function productParams(): Promise<{ id: string }[]> {
	const { total } = await getProductPage(1);
	return Array.from({ length: total }, (_, i) => ({ id: String(i + 1) }));
}
