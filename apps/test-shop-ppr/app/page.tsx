import { redirect } from "next/navigation";

// This app serves only the PPR strategy.
export default function Home() {
	redirect("/ppr");
}
