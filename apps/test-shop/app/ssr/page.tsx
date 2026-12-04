import { SsrList } from "./list.tsx";

export const dynamic = "force-dynamic";

export default function Page() {
	return <SsrList page={1} />;
}
