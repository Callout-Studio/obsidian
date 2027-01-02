/**
 * tests/readingRenderedText.test.ts — Reading view finds callouts in text that Obsidian
 * has rendered. Code and comments are out of it already, so a backtick or a `%%` that is
 * left is only text, and hides no callout.
 */
import { readingHarness } from "./support/readingHarness";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

/** The callouts that are drawn in a paragraph, with the text each one shows. */
function drawn(markup: string, source: string): string[] {
	const root = readingHarness().render(`<p>${markup}</p>`, source);
	return root.querySelectorAll(".cs-inline-callout").map((pill) => pill.textContent ?? "");
}

describe("Reading view beside signs that are only text", () => {
	it("draws a callout after a comment that Obsidian does not hide", () => {
		assert.deepEqual(drawn("text %%a\nb%% [!tip]", "text %%a\nb%% [!tip]"), ["Tip"]);
		assert.deepEqual(drawn("50%% off [!tip]{now} [!note]", "50%% off [!tip]{now} [!note]"), ["now", "Note"]);
	});

	it("draws a callout between escaped backticks", () => {
		assert.deepEqual(drawn("`a [!tip]{b} c`", "\\`a [!tip]{b} c\\`"), ["b"]);
		assert.deepEqual(drawn("`[!tip]` [!note]", "\\`\\[!tip]\\` [!note]"), ["Note"]);
	});

	it("leaves real code as it is", () => {
		assert.deepEqual(drawn("<code>[!tip]</code> [!note]", "`[!tip]` [!note]"), ["Note"]);
	});
});
