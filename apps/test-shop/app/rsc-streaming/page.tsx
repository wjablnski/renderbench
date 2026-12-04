import { StreamingListView } from "@renderbench/shop-ui";

export const dynamic = "force-dynamic";

export default function Page() {
	return (
		<StreamingListView
			prefix="/rsc-streaming"
			page={1}
			init={{ cache: "no-store" }}
		/>
	);
}
