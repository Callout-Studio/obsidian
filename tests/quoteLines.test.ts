/**
 * tests/quoteLines.test.ts — which blockquote a callout's source line is in.
 *
 * `analyzeQuoteLines` is what lets the context menu tell nested callouts
 * apart from source text: the depth each line really belongs to, and which
 * `[!x]` lines really open a callout. The cases below are the ones a plain
 * `>` count gets wrong; the lazy-continuation one was checked against how
 * Obsidian 1.15.1 renders it.
 */
import assert from "node:assert";
import { describe, it } from "node:test";
import { analyzeQuoteLines } from "../src/editor/contextmenu/quoteLines";

const depths = (source: string) => analyzeQuoteLines(source.split("\n")).map((line) => line.depth);
const headers = (source: string) =>
	analyzeQuoteLines(source.split("\n")).flatMap((line, index) => (line.isHeader ? [index] : []));

describe("analyzeQuoteLines — depth", () => {
	it("counts markers, with or without spaces between them", () => {
		// One line at a time: in a row, each shallower line would be lazy.
		for (const [line, depth] of [
			["> a", 1],
			[">> b", 2],
			["> > c", 2],
			[">  > d", 2],
			["  > e", 1],
		] as const) {
			assert.deepStrictEqual(depths(line), [depth], line);
		}
	});

	it("keeps a lazy continuation at the depth of the paragraph it continues", () => {
		// Obsidian renders "lazy" inside the tip, as CommonMark says.
		assert.deepStrictEqual(depths("> [!note] O\n> > [!tip] I\n> > text\n> lazy"), [1, 2, 2, 2]);
	});

	it("lets a blank `>` end the deeper paragraph, so the next line is not lazy", () => {
		assert.deepStrictEqual(depths("> > text\n>\n> after"), [2, 1, 1]);
	});

	it("does not continue a paragraph through a line that starts a block", () => {
		for (const start of ["# Heading", "- item", "1. item", "```", "---", "<div>"]) {
			assert.deepStrictEqual(depths(`> > text\n> ${start}`), [2, 1], start);
		}
	});

	it("does not continue anything that is not a paragraph", () => {
		assert.deepStrictEqual(depths("> > # Heading\n> after"), [2, 1]);
	});

	it("keeps code lines at their fence's depth, whatever they start with", () => {
		assert.deepStrictEqual(depths("> ```\n> > not a quote\n> ```\n> after"), [1, 1, 1, 1]);
	});

	it("closes a fence when its blockquote ends", () => {
		assert.deepStrictEqual(depths("> > ```\n> > code\n> after"), [2, 2, 1]);
	});
});

describe("analyzeQuoteLines — headers", () => {
	it("finds a callout header and a nested one", () => {
		assert.deepStrictEqual(headers("> [!note] O\n> > [!tip] I\n> > body"), [0, 1]);
	});

	it("lets a deeper blockquote open a callout in mid-paragraph", () => {
		assert.deepStrictEqual(headers("> [!note] O\n> text\n> > [!tip] I"), [0, 2]);
	});

	it("refuses a `[!x]` on a quote's later line, after a blank `>` too", () => {
		// `[!x]` opens a callout only on the first line of its quote; further
		// down the same quote it is text (quotePrefix.ts' opensCallout).
		assert.deepStrictEqual(headers("> [!note] O\n>\n> [!tip] text"), [0]);
	});

	it("refuses a `[!x]` that only continues a paragraph on its depth", () => {
		assert.deepStrictEqual(headers("> [!note] O\n> text\n> [!tip] still text"), [0]);
	});

	it("refuses a `[!x]` carried by a lazy line", () => {
		assert.deepStrictEqual(headers("> > text\n> [!tip] lazy"), []);
	});

	it("refuses a `[!x]` inside a fenced code block", () => {
		assert.deepStrictEqual(headers("> [!note] O\n> ```\n> [!tip] code\n> ```"), [0]);
	});

	it("takes a header after a blank `>` or a closed fence again", () => {
		assert.deepStrictEqual(headers("> [!note] O\n> > [!tip] A\n>\n> > [!tip] B"), [0, 1, 3]);
		assert.deepStrictEqual(headers("> [!note] O\n> ```\n> ```\n> > [!tip] I"), [0, 3]);
	});
});
