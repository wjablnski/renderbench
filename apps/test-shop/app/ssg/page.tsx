import { ServerListView } from "@renderbench/shop-ui";

export const dynamic = "force-static";

export default function Page() {
	return (
		<ServerListView prefix="/ssg" page={1} init={{ cache: "force-cache" }} />
	);
}
