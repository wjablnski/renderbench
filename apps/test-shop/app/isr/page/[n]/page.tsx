import { listPageParams, ServerListView } from "@renderbench/shop-ui";

export const revalidate = 60;
export const dynamicParams = false;
export const generateStaticParams = listPageParams;

export default async function Page({ params }: PageProps<"/isr/page/[n]">) {
	const page = Number((await params).n);
	return (
		<ServerListView
			prefix="/isr"
			page={page}
			init={{ next: { revalidate: 60 } }}
		/>
	);
}
