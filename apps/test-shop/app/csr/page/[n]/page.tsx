import { CsrListView, listPageParams } from "@renderbench/shop-ui";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = listPageParams;

export default async function Page({ params }: PageProps<"/csr/page/[n]">) {
	return <CsrListView prefix="/csr" page={Number((await params).n)} />;
}
