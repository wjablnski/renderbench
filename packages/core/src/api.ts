/** Contract between the mock API and the test shops. */

export type CatalogProduct = {
	id: number;
	name: string;
	description: string;
	/** Path of the product image, served by the shop as a static asset. */
	image: string;
};

export type ProductListPage = {
	page: number;
	pageCount: number;
	total: number;
	products: CatalogProduct[];
};

export type Offer = {
	productId: number;
	priceCents: number;
	stock: number;
};

export type OfferList = {
	offers: Offer[];
};
