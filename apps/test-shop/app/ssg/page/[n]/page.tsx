import { listPageParams, ServerListView } from "@renderbench/shop-ui";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = listPageParams;

export default async function Page({ params }: PageProps<"/ssg/page/[n]">) {
	const page = Number((await params).n);
	return (
		<ServerListView prefix="/ssg" page={page} init={{ cache: "force-cache" }} />
	);
}
