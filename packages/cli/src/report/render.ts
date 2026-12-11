// A report is a list of blocks rendered twice, as Markdown and as one self-contained HTML file (NFR-REP-003, -004).

export type Block =
	| { kind: "heading"; level: 1 | 2 | 3 | 4; text: string }
	| { kind: "paragraph"; text: string }
	| { kind: "list"; items: string[] }
	| {
			kind: "table";
			caption: string;
			head: string[];
			rows: string[][];
			/** Columns to right-align (numbers). */
			numeric?: number[];
	  };

const markdownCell = (text: string) =>
	text.replaceAll("|", "\\|").replaceAll("\n", " ");

export function renderMarkdown(blocks: readonly Block[]): string {
	const parts = blocks.map((block) => {
		switch (block.kind) {
			case "heading":
				return `${"#".repeat(block.level)} ${block.text}`;
			case "paragraph":
				return block.text;
			case "list":
				return block.items.map((item) => `- ${item}`).join("\n");
			default: {
				const align = block.head.map((_, i) =>
					block.numeric?.includes(i) ? "--:" : "---",
				);
				const row = (cells: string[]) =>
					`| ${cells.map(markdownCell).join(" | ")} |`;
				return [
					`*${block.caption}*`,
					"",
					row(block.head),
					`| ${align.join(" | ")} |`,
					...block.rows.map(row),
				].join("\n");
			}
		}
	});
	return `${parts.join("\n\n")}\n`;
}

const escapeHtml = (text: string) =>
	text
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;");

// Near-black on white and a dark blue accent: contrast well above WCAG AA (design D5).
const STYLE = `
body { font: 16px/1.5 system-ui, sans-serif; color: #1a1a1a; background: #fff; margin: 0; }
main { max-width: 72rem; margin: 0 auto; padding: 2rem 1rem 4rem; }
h1, h2, h3, h4 { line-height: 1.25; }
h2 { border-bottom: 2px solid #1d3d6e; padding-bottom: .25rem; margin-top: 2.5rem; }
h3 { margin-top: 2rem; color: #1d3d6e; }
table { border-collapse: collapse; margin: .5rem 0 1.5rem; font-variant-numeric: tabular-nums; }
caption { text-align: left; font-weight: 600; padding-bottom: .25rem; }
th, td { border: 1px solid #8a8a8a; padding: .25rem .6rem; text-align: left; }
thead th { background: #e8edf5; }
.num { text-align: right; }
`;

export function renderHtml(title: string, blocks: readonly Block[]): string {
	const body = blocks.map((block) => {
		switch (block.kind) {
			case "heading":
				return `<h${block.level}>${escapeHtml(block.text)}</h${block.level}>`;
			case "paragraph":
				return `<p>${escapeHtml(block.text)}</p>`;
			case "list":
				return `<ul>${block.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
			default: {
				const cls = (i: number) =>
					block.numeric?.includes(i) ? ' class="num"' : "";
				const head = block.head
					.map((cell, i) => `<th scope="col"${cls(i)}>${escapeHtml(cell)}</th>`)
					.join("");
				const rows = block.rows
					.map(
						(cells) =>
							`<tr>${cells
								.map((cell, i) =>
									i === 0
										? `<th scope="row">${escapeHtml(cell)}</th>`
										: `<td${cls(i)}>${escapeHtml(cell)}</td>`,
								)
								.join("")}</tr>`,
					)
					.join("\n");
				return `<table>\n<caption>${escapeHtml(block.caption)}</caption>\n<thead><tr>${head}</tr></thead>\n<tbody>\n${rows}\n</tbody>\n</table>`;
			}
		}
	});
	return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>${STYLE}</style>
</head>
<body>
<main>
${body.join("\n")}
</main>
</body>
</html>
`;
}
