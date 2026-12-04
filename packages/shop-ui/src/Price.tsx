import type { Offer } from "@renderbench/core";
import { formatPrice } from "./format.ts";

export function Price({ offer }: { offer: Offer }) {
	return <span>{formatPrice(offer.priceCents)}</span>;
}
