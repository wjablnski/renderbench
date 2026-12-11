import type { ReactNode } from "react";

export type Field = {
	name: string;
	label: string;
	value: string;
	options: readonly { value: string; label: string }[];
};

/** A GET form: the choice lives in the URL and works without JavaScript (REQ-DASH-002). */
export function Filters({
	fields,
	children,
}: {
	fields: Field[];
	children?: ReactNode;
}) {
	return (
		<form method="get" className="filters" aria-label="Filters">
			{children}
			{fields.map((f) => (
				<label key={f.name}>
					{f.label}
					<select
						name={f.name}
						defaultValue={f.value}
						disabled={f.options.length < 2}
					>
						{f.options.map((o) => (
							<option key={o.value} value={o.value}>
								{o.label}
							</option>
						))}
					</select>
				</label>
			))}
			<button type="submit">Apply</button>
		</form>
	);
}

export const options = (values: readonly (string | number)[]) =>
	values.map((v) => ({ value: String(v), label: String(v) }));
