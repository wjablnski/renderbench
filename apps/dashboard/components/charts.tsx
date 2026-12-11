import type { NetworkProfile } from "@renderbench/core";
import { formatKiB, formatMetric } from "../lib/format.ts";
import { type Cell, HEAT_THRESHOLDS, type Metric } from "../lib/view.ts";

/** 0 and round steps of 1, 2 or 5 × 10^k up to at least `max`. */
export function niceTicks(max: number): number[] {
	if (!(max > 0)) return [0, 1];
	const raw = max / 5;
	const magnitude = 10 ** Math.floor(Math.log10(raw));
	const step =
		([1, 2, 5, 10].find((m) => m * magnitude >= raw) as number) * magnitude;
	const count = Math.ceil(max / step - 1e-9);
	return Array.from({ length: count + 1 }, (_, i) =>
		Number((i * step).toPrecision(12)),
	);
}

const HEAT_LABELS = [
	`< ${HEAT_THRESHOLDS[0]}×`,
	...HEAT_THRESHOLDS.slice(1).map((t, i) => `${HEAT_THRESHOLDS[i]}–${t}×`),
	`≥ ${HEAT_THRESHOLDS.at(-1)}×`,
];

export function HeatLegend() {
	return (
		<ul
			className="legend"
			aria-label="Colour scale: median relative to the fastest strategy in the column"
		>
			<li>Median ÷ fastest in column:</li>
			{HEAT_LABELS.map((label, bin) => (
				<li key={label}>
					<span className={`swatch heat-${bin}`} aria-hidden="true" />
					{label}
				</li>
			))}
		</ul>
	);
}

/** Strategy × network profile; colour = bin relative to the column's best, text = absolute median (REQ-DASH-003). */
export function Heatmap({
	grid,
	networks,
	metric,
}: {
	grid: Cell[][];
	networks: readonly NetworkProfile[];
	metric: Metric;
}) {
	return (
		<div className="scroll">
			<HeatLegend />
			<table className="heatmap">
				<caption className="sr-only">
					Median {metric.toUpperCase()} per strategy and network profile; darker
					is slower relative to the fastest strategy in the same column.
				</caption>
				<thead>
					<tr>
						<th scope="col">Strategy</th>
						{networks.map((n) => (
							<th scope="col" key={n} style={{ textAlign: "center" }}>
								{n}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{grid.map((row) => (
						<tr key={row[0]?.strategy}>
							<th scope="row">{row[0]?.strategy}</th>
							{row.map((cell) =>
								cell.box && cell.bin !== null ? (
									<td
										key={cell.network}
										className={`cell heat-${cell.bin}`}
										title={`${cell.strategy}, ${cell.network}: median ${formatMetric(metric, cell.box.median)}, IQR ${formatMetric(metric, cell.box.q1)}–${formatMetric(metric, cell.box.q3)}, n = ${cell.box.n}${cell.failed ? `, ${cell.failed} failed` : ""} (${HEAT_LABELS[cell.bin]} fastest)`}
									>
										{formatMetric(metric, cell.box.median)}
										<small>
											n = {cell.box.n}
											{cell.failed > 0 && ` · ${cell.failed} failed`}
										</small>
									</td>
								) : (
									<td key={cell.network} className="cell empty">
										no data
										{cell.failed > 0 && <small>{cell.failed} failed</small>}
									</td>
								),
							)}
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}

const W = 720;
const LEFT = 120;
const RIGHT = 84;
const ROW = 32;
const TOP = 8;
const AXIS = 32;

function Axis({
	ticks,
	x,
	height,
	format,
	title,
}: {
	ticks: number[];
	x: (v: number) => number;
	height: number;
	format: (v: number) => string;
	title: string;
}) {
	return (
		<g>
			{ticks.map((t) => (
				<g key={t}>
					<line
						className={t === 0 ? "axis" : "grid"}
						x1={x(t)}
						x2={x(t)}
						y1={TOP}
						y2={height}
					/>
					<text x={x(t)} y={height + 16} textAnchor="middle">
						{t === ticks.at(-1) ? `${format(t)} ${title}` : format(t)}
					</text>
				</g>
			))}
		</g>
	);
}

/** One horizontal box per strategy for one network profile (REQ-DASH-004). */
export function BoxPanel({
	cells,
	metric,
	network,
}: {
	cells: Cell[];
	metric: Metric;
	network: NetworkProfile;
}) {
	const max = Math.max(0, ...cells.map((c) => c.box?.max ?? 0));
	const ticks = niceTicks(max);
	const top = ticks.at(-1) as number;
	const x = (v: number) => LEFT + (v / top) * (W - LEFT - RIGHT);
	const height = TOP + cells.length * ROW;
	const unit = metric === "cls" ? "score" : "ms";
	const tick = (v: number) =>
		metric === "cls" ? String(v) : String(Math.round(v));
	return (
		<figure style={{ margin: 0 }}>
			<h3>{network}</h3>
			<div className="scroll">
				<svg
					className="chart"
					viewBox={`0 0 ${W} ${height + AXIS}`}
					role="img"
					aria-label={`Box plots of ${metric.toUpperCase()} per strategy under ${network}. ${cells
						.map((c) =>
							c.box
								? `${c.strategy}: median ${formatMetric(metric, c.box.median)}`
								: `${c.strategy}: no data`,
						)
						.join("; ")}.`}
				>
					<Axis
						ticks={ticks}
						x={x}
						height={height}
						format={tick}
						title={unit}
					/>
					{cells.map((c, i) => {
						const cy = TOP + i * ROW + ROW / 2;
						const b = c.box;
						return (
							<g key={c.strategy} className="mark">
								<title>
									{b
										? `${c.strategy}: median ${formatMetric(metric, b.median)}, IQR ${formatMetric(metric, b.q1)}–${formatMetric(metric, b.q3)}, whiskers ${formatMetric(metric, b.low)}–${formatMetric(metric, b.high)}, ${b.outliers.length} outliers, n = ${b.n}${c.failed ? `, ${c.failed} failed` : ""}`
										: `${c.strategy}: no data`}
								</title>
								<rect
									className="hit"
									x={0}
									y={cy - ROW / 2}
									width={W}
									height={ROW}
								/>
								<text
									className="label"
									x={LEFT - 12}
									y={cy + 4}
									textAnchor="end"
								>
									{c.strategy}
								</text>
								{b ? (
									<>
										<line
											className="whisker"
											x1={x(b.low)}
											x2={x(b.q1)}
											y1={cy}
											y2={cy}
										/>
										<line
											className="whisker"
											x1={x(b.q3)}
											x2={x(b.high)}
											y1={cy}
											y2={cy}
										/>
										<line
											className="whisker"
											x1={x(b.low)}
											x2={x(b.low)}
											y1={cy - 5}
											y2={cy + 5}
										/>
										<line
											className="whisker"
											x1={x(b.high)}
											x2={x(b.high)}
											y1={cy - 5}
											y2={cy + 5}
										/>
										<rect
											className="box"
											x={x(b.q1)}
											y={cy - 8}
											width={Math.max(1, x(b.q3) - x(b.q1))}
											height={16}
											rx={2}
										/>
										<line
											className="median"
											x1={x(b.median)}
											x2={x(b.median)}
											y1={cy - 8}
											y2={cy + 8}
										/>
										{b.outliers.map((o, k) => (
											<circle
												key={k}
												className="outlier"
												cx={x(o)}
												cy={cy}
												r={4}
											/>
										))}
										<text x={W - RIGHT + 8} y={cy + 4}>
											n = {b.n}
											{c.failed > 0 && ` (${c.failed}✕)`}
										</text>
									</>
								) : (
									<text x={LEFT} y={cy + 4}>
										no data{c.failed > 0 && ` (${c.failed} failed)`}
									</text>
								)}
							</g>
						);
					})}
				</svg>
			</div>
		</figure>
	);
}

export type Bar = { label: string; value: number; title: string };

/** Horizontal bars from a zero baseline with a 4 px rounded data end (REQ-DASH-006). */
export function Bars({ bars, label }: { bars: Bar[]; label: string }) {
	const max = Math.max(0, ...bars.map((b) => b.value));
	const ticks = niceTicks(max / 1024).map((t) => t * 1024);
	const top = ticks.at(-1) as number;
	const x = (v: number) => LEFT + (v / top) * (W - LEFT - RIGHT);
	const height = TOP + bars.length * ROW;
	return (
		<div className="scroll">
			<svg
				className="chart"
				viewBox={`0 0 ${W} ${height + AXIS}`}
				role="img"
				aria-label={label}
			>
				<Axis
					ticks={ticks}
					x={x}
					height={height}
					format={(v) => String(Math.round(v / 1024))}
					title="KiB"
				/>
				{bars.map((b, i) => {
					const y = TOP + i * ROW + 8;
					const w = Math.max(4, x(b.value) - LEFT);
					return (
						<g key={b.label} className="mark">
							<title>{b.title}</title>
							<rect className="hit" x={0} y={y - 8} width={W} height={ROW} />
							<text className="label" x={LEFT - 12} y={y + 12} textAnchor="end">
								{b.label}
							</text>
							<path
								className="bar"
								d={`M${LEFT} ${y}h${w - 4}a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4h${-(w - 4)}z`}
							/>
							<text x={LEFT + w + 6} y={y + 12}>
								{formatKiB(b.value)}
							</text>
						</g>
					);
				})}
			</svg>
		</div>
	);
}
