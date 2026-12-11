// NFR-DASH-004: every page of a running dashboard against a database with at least one experiment and one
// build-stats upload. Pages render without JavaScript, so HTTP and HTML checks are enough (design D7).
import assert from "node:assert/strict";

const base = process.env.DASHBOARD_URL ?? "http://localhost:3002";

async function page(path: string, status = 200): Promise<string> {
	const response = await fetch(new URL(path, base));
	const html = await response.text();
	assert.equal(response.status, status, `${path}: status ${response.status}`);
	console.log(`ok ${status} ${path}`);
	return html;
}

const home = await page("/");
const id = home.match(/href="\/experiments\/([0-9a-f-]{36})"/)?.[1];
assert.ok(id, "the experiments list links to an experiment");

const experiment = await page(`/experiments/${id}`);
for (const marker of [
	"Median LCP",
	'class="cell heat-',
	'role="img"',
	"Table view",
]) {
	assert.ok(experiment.includes(marker), `experiment page contains ${marker}`);
}
// Unknown filter values fall back to configured ones (design D5).
assert.ok(
	(await page(`/experiments/${id}?metric=ttfb&page=nope&cpu=x`)).includes(
		"Median TTFB",
	),
);
await page("/experiments/not-a-uuid", 404);
await page("/experiments/00000000-0000-4000-8000-000000000000", 404);

assert.ok(
	(await page(`/compare?a=${id}&b=${id}&metric=fcp`)).includes(
		"combinations compared",
	),
);
assert.ok((await page("/build")).includes("Routes and client components"));
console.log("dashboard smoke test passed");
