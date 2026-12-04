"use client";

import { ErrorState } from "@renderbench/shop-ui";
import { useEffect } from "react";

export default function ErrorPage({ error }: { error: unknown }) {
	useEffect(() => {
		console.error(error);
	}, [error]);
	return <ErrorState />;
}
