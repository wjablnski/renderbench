import type { Metric } from "./view.ts";

const ms = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });

export const formatMetric = (metric: Metric, value: number) =>
	metric === "cls" ? value.toFixed(3) : `${ms.format(value)} ms`;

export const formatKiB = (bytes: number) => `${(bytes / 1024).toFixed(1)} KiB`;

export const formatDate = (iso: string) =>
	`${new Date(iso).toLocaleString("en-GB", {
		dateStyle: "medium",
		timeStyle: "short",
		timeZone: "UTC",
	})} UTC`;

export const formatP = (p: number) =>
	Number.isNaN(p) ? "—" : p < 0.001 ? "< 0.001" : p.toFixed(3);

export const formatChange = (change: number) =>
	Number.isNaN(change)
		? "—"
		: `${change > 0 ? "+" : change < 0 ? "−" : "±"}${Math.abs(change * 100).toFixed(1)}%`;
