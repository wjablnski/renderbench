import { listPageParams } from "@renderbench/shop-ui";
import { PprList } from "../../list.tsx";

export const generateStaticParams = listPageParams;

export default async function Page({ params }: PageProps<"/ppr/page/[n]">) {
	return <PprList page={Number((await params).n)} />;
}
