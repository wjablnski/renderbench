import { expect, test } from "vitest";
import { clientReferences, inlinePayload } from "./build.ts";

test("collects unique client references from RSC payload rows", () => {
	const payload = [
		'0:{"P":null}',
		'5:I[6372,["/_next/static/chunks/a.js"],"AddToCartButton"]',
		'7:I[9218,["/_next/static/chunks/b.js"],"Image"]',
		'8:I[62307,[],""]',
		'9:I[6372,["/_next/static/chunks/a.js"],"AddToCartButton"]',
		'a:["$","div",null,{"children":"I[1,[],\\"x\\"]"}]',
	].join("\n");
	expect(clientReferences(payload)).toEqual([
		"62307#",
		"6372#AddToCartButton",
		"9218#Image",
	]);
});

test("reads the inline RSC payload from HTML", () => {
	const html =
		'<script>self.__next_f.push([1,"5:I[6372,[],\\"AddToCartButton\\"]\\n"])</script>' +
		'<script>self.__next_f.push([1,"7:I[9218,[],\\"Image\\"]"])</script>';
	expect(clientReferences(inlinePayload(html))).toEqual([
		"6372#AddToCartButton",
		"9218#Image",
	]);
});
