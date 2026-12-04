import {
	getPageOffers,
	ListHeading,
	ListWithStreamedPrices,
	started,
} from "@renderbench/shop-ui";
import { cachedProductPage } from "./catalog.ts";

export async function PprList({ page }: { page: number }) {
	const offers = started(getPageOffers(page));
	const catalog = await cachedProductPage(page);
	return (
		<>
			<ListHeading page={page} />
			<ListWithStreamedPrices prefix="/ppr" catalog={catalog} offers={offers} />
		</>
	);
}
