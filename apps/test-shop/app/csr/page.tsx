import { CsrListView } from "@renderbench/shop-ui";

// The server only prerenders the shell; all product data is fetched in the browser.
export const dynamic = "force-static";

export default function Page() {
	return <CsrListView prefix="/csr" page={1} />;
}
