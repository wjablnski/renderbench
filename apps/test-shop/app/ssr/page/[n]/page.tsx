import { SsrList } from "../../list.tsx";

export const dynamic = "force-dynamic";

export default async function Page({ params }: PageProps<"/ssr/page/[n]">) {
	return <SsrList page={Number((await params).n)} />;
}
