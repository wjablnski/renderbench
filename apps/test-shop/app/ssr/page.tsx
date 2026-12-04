import { ServerListView } from "@renderbench/shop-ui";

export const dynamic = "force-dynamic";

export default function Page() {
	return <ServerListView prefix="/ssr" page={1} init={{ cache: "no-store" }} />;
}
