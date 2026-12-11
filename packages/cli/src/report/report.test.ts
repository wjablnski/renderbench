import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fixtureResult } from "@renderbench/core/fixture";
import { expect, test } from "vitest";
import { analyse } from "./analyse.ts";
import { buildReport, formatP } from "./build.ts";
import { report } from "./index.ts";
import { renderHtml, renderMarkdown } from "./render.ts";

const result = fixtureResult();
const blocks = buildReport(result, analyse(result));

test("Markdown contains the experiment, the dirty warning, statistics and pairwise tests", () => {
	const md = renderMarkdown(blocks);
	expect(md).toContain("# renderbench report — fixture");
	expect(md).toContain("Warning: the working tree had uncommitted changes");
	expect(md).toContain(
		"### Product page · network none · CPU 1× · API latency 300 ms · cold cache",
	);
	expect(md).toContain("| ssr | 5 | 1 | 403 |");
	expect(md).toMatch(
		/Kruskal–Wallis: H = [\d.]+, df = 1, p = [\d.]+ — the strategies differ\./,
	);
	expect(md).toContain("| ssr vs ssg | ssg |");
	expect(md).toContain("How to read this report");
});

test("HTML is self-contained, escaped and uses accessible tables", () => {
	const html = renderHtml("a <b> & c", [
		...blocks,
		{ kind: "paragraph", text: "<script>alert(1)</script>" },
	]);
	expect(html).toContain('<html lang="en">');
	expect(html).toContain("<title>a &lt;b&gt; &amp; c</title>");
	expect(html).not.toContain("<script>");
	expect(html).toContain("<caption>LCP by strategy</caption>");
	expect(html).toContain('<th scope="col"');
	expect(html).toContain('<th scope="row">ssr</th>');
	expect(html).not.toMatch(/<link|<script|src="http/);
});

test("formatP", () => {
	expect(formatP(Number.NaN)).toBe("—");
	expect(formatP(0.0004)).toBe("< 0.001");
	expect(formatP(0.04567)).toBe("0.0457");
});

test("report writes three files, never overwrites, and rejects invalid input", () => {
	const dir = mkdtempSync(join(tmpdir(), "rbench-report-"));
	const file = join(dir, "x.json");
	writeFileSync(file, JSON.stringify(result));
	expect(report([file])).toBe(0);
	for (const name of ["report.md", "report.html", "measurements.csv"]) {
		expect(existsSync(join(dir, "x-report", name))).toBe(true);
	}
	const before = readFileSync(join(dir, "x-report", "report.md"), "utf8");
	expect(report([file])).toBe(1);
	expect(readFileSync(join(dir, "x-report", "report.md"), "utf8")).toBe(before);

	const bad = join(dir, "bad.json");
	writeFileSync(bad, JSON.stringify({ ...result, seed: -1 }));
	expect(report([bad])).toBe(1);
	expect(existsSync(join(dir, "bad-report"))).toBe(false);
});
