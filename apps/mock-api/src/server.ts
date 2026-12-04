import {
	createServer as createHttpServer,
	type Server,
	type ServerResponse,
} from "node:http";
import { catalog, offers, PAGE_COUNT, PAGE_SIZE } from "./data.ts";

type Reply = { status: number; body: unknown };

const notFound = (what: string): Reply => ({
	status: 404,
	body: { error: `${what} not found` },
});
const badRequest = (error: string): Reply => ({ status: 400, body: { error } });

/** Parses a positive integer; anything else (including "1.5", "1e2", "") is malformed. */
function parseId(value: string | null): number | undefined {
	return value !== null && /^[1-9]\d{0,5}$/.test(value)
		? Number(value)
		: undefined;
}

function pageRange(page: number): { start: number; end: number } {
	return { start: (page - 1) * PAGE_SIZE, end: page * PAGE_SIZE };
}

function productPage(url: URL): Reply {
	const page = parseId(url.searchParams.get("page"));
	if (page === undefined)
		return badRequest("query parameter 'page' must be a positive integer");
	if (page > PAGE_COUNT) return notFound(`page ${page}`);
	const { start, end } = pageRange(page);
	return {
		status: 200,
		body: {
			page,
			pageCount: PAGE_COUNT,
			total: catalog.length,
			products: catalog.slice(start, end),
		},
	};
}

function product(rawId: string): Reply {
	const id = parseId(rawId);
	if (id === undefined)
		return badRequest("product id must be a positive integer");
	const found = catalog[id - 1];
	return found ? { status: 200, body: found } : notFound(`product ${id}`);
}

function offerList(url: URL): Reply {
	const rawIds = url.searchParams.get("ids");
	const rawPage = url.searchParams.get("page");
	if ((rawIds === null) === (rawPage === null))
		return badRequest("pass exactly one of 'ids' or 'page'");

	if (rawPage !== null) {
		const page = parseId(rawPage);
		if (page === undefined)
			return badRequest("query parameter 'page' must be a positive integer");
		if (page > PAGE_COUNT) return notFound(`page ${page}`);
		const { start, end } = pageRange(page);
		return { status: 200, body: { offers: offers.slice(start, end) } };
	}

	const ids = (rawIds ?? "").split(",").map(parseId);
	if (!ids.every((id): id is number => id !== undefined)) {
		return badRequest(
			"'ids' must be a comma-separated list of positive integers",
		);
	}
	const missing = ids.find((id) => offers[id - 1] === undefined);
	if (missing !== undefined) return notFound(`product ${missing}`);
	return { status: 200, body: { offers: ids.map((id) => offers[id - 1]) } };
}

function route(url: URL): Reply {
	if (url.pathname === "/products") return productPage(url);
	const productMatch = /^\/products\/([^/]+)$/.exec(url.pathname);
	if (productMatch?.[1] !== undefined) return product(productMatch[1]);
	if (url.pathname === "/offers") return offerList(url);
	return notFound(`route ${url.pathname}`);
}

function send(res: ServerResponse, { status, body }: Reply): void {
	res.writeHead(status, {
		"Content-Type": "application/json",
		// The CSR pages call the API straight from the browser (REQ-API-010).
		"Access-Control-Allow-Origin": "*",
	});
	res.end(JSON.stringify(body));
}

export function createServer(): Server {
	return createHttpServer((req, res) => {
		const url = new URL(req.url ?? "/", "http://localhost");
		if (req.method !== "GET")
			return send(res, { status: 405, body: { error: "method not allowed" } });
		send(res, route(url));
	});
}
