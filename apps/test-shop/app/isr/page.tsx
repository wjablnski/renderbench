import { ServerListView } from "@renderbench/shop-ui";

export const revalidate = 60;

export default function Page() {
	return (
		<ServerListView
			prefix="/isr"
			page={1}
			init={{ next: { revalidate: 60 } }}
		/>
	);
}
