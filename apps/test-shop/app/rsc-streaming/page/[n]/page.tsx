import { StreamingListView } from "@renderbench/shop-ui";

export const dynamic = "force-dynamic";

export default async function Page({
	params,
}: PageProps<"/rsc-streaming/page/[n]">) {
	const page = Number((await params).n);
	return (
		<StreamingListView
			prefix="/rsc-streaming"
			page={page}
			init={{ cache: "no-store" }}
		/>
	);
}
