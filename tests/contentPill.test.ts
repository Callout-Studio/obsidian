/**
 * tests/contentPill.test.ts — an inline callout with text of its own,
 * `[!id]{text}`: where a click puts the cursor, and which text may stay in it. How it
 * is drawn is in e2e/stories/calloutForms.e2e.ts and livePreview.e2e.ts.
 */
import assert from "node:assert";
import { describe, it } from "node:test";
import { rendersAsOneParagraph } from "../src/editor/livepreview/contentPillRender";
import { contentPayloadStart, scanLineForCalloutTokens, tokenEnd } from "../src/editor/calloutTokens";

describe("payload start", () => {
	/**
	 * Where clicking a pill puts the caret. The widget has no token at click
	 * time — only the width of the span it replaced — so it re-derives the
	 * payload's offset from that width, and this checks the derivation against
	 * what the scanner actually produces.
	 */
	const payloadStartOf = (line: string, tokenIndex = 0): number => {
		const token = scanLineForCalloutTokens(line, { inlineContent: true })[tokenIndex];
		assert.ok(token?.content, `no content token at ${tokenIndex} in ${line}`);
		return contentPayloadStart(token.from, tokenEnd(token) - token.from, token.content.text.length);
	};

	it("lands on the payload's first character", () => {
		const line = "[!warning]{text}";
		assert.strictEqual(payloadStartOf(line), 11);
		assert.strictEqual(line[payloadStartOf(line)], "t");
	});

	it("counts the metadata a token carries", () => {
		// The mistake the token WIDTH exists to prevent: `rawId` is the type
		// alone, so deriving the span from it lands short by `|purple`.
		const line = "[!note|purple]{hi}";
		assert.strictEqual(line[payloadStartOf(line)], "h");
	});

	it("stays inside its own pill when two sit back to back", () => {
		const line = "[!warning]{first}[!warning]{second}";
		assert.strictEqual(line[payloadStartOf(line, 0)], "f");
		assert.strictEqual(line[payloadStartOf(line, 1)], "s");
	});

	it("offsets to the closing brace at the payload's full length", () => {
		const line = "Text before [!warning]{text} after";
		const start = payloadStartOf(line);
		assert.strictEqual(line.slice(start, start + 4), "text");
		assert.strictEqual(line[start + 4], "}");
	});
});

describe("payload unwrap guard", () => {
	const text = (s: string) => ({ kind: "text" as const, text: s });
	const el = (tag: string) => ({ kind: "element" as const, tag });

	it("accepts a single paragraph", () => {
		assert.strictEqual(rendersAsOneParagraph([el("P")]), true);
	});

	it("ignores the renderer's surrounding whitespace", () => {
		assert.strictEqual(rendersAsOneParagraph([text("\n"), el("P"), text("\n")]), true);
	});

	it("refuses block markdown", () => {
		// `[!x]{- a}` renders as a list, `[!x]{# h}` as a heading. Either one
		// inside an inline pill would drop a block box into a line of prose.
		assert.strictEqual(rendersAsOneParagraph([el("UL")]), false);
		assert.strictEqual(rendersAsOneParagraph([el("H1")]), false);
		assert.strictEqual(rendersAsOneParagraph([el("P"), el("P")]), false);
	});

	it("refuses anything that is not wrapped at all", () => {
		assert.strictEqual(rendersAsOneParagraph([]), false);
		assert.strictEqual(rendersAsOneParagraph([text("bare")]), false);
		assert.strictEqual(rendersAsOneParagraph([el("P"), text("tail")]), false);
	});
});
