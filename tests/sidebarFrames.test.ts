/**
 * The top of the two vault sidebars (finding S10-05), as Obsidian draws the
 * top of its own panes: the pane's field in a `.search-row`; one small icon
 * button at the end of the pane's first row (help beside Convert selected, the
 * format filter beside the type field), not in a row of its own; and the count
 * over one line (`.search-results-info`). No title or sentence of the plugin's
 * own, and nothing of it scrolls with the results.
 *
 * And what each note's group in them can do (ui/sidebarResults.ts): fold its
 * results away with Obsidian's own triangle, and stay folded through a redraw.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { en } from "../src/i18n/en";
import {
	createPortableConversionFrame,
	splitSelectionSummary,
	updatePortableSelection,
} from "../src/portable/portableConversionFrame";
import { fakeDom } from "./support/fakeDom";
import { localeEntries } from "./support/localeTables";

describe("the selection line of Review conversion", () => {
	/** A plan with only what the selection line reads. */
	const plan = (selected: number, total: number, links: number): never =>
		({ selectedIds: new Array(selected).fill("x"), changes: new Array(total).fill({}), linkCount: links }) as never;

	it("puts the replacements and the heading links on two lines of their own", () => {
		fakeDom.light();
		const root = fakeDom.document.body.createDiv();
		const frame = createPortableConversionFrame(root as unknown as HTMLElement, () => {});
		try {
			updatePortableSelection(frame, plan(74, 74, 3), true);
			assert.equal(frame.summary.textContent, "74 of 74 replacements selected");
			assert.equal(frame.links.textContent, "3 heading links to update");
			assert.equal(frame.links.hidden, false);
			// No link to update is no news: the second line goes, not "0".
			updatePortableSelection(frame, plan(2, 5, 0), true);
			assert.equal(frame.summary.textContent, "2 of 5 replacements selected");
			assert.equal(frame.links.textContent, "");
			assert.equal(frame.links.hidden, true);
			// Nothing to review yet: both lines empty.
			updatePortableSelection(frame, undefined, false);
			assert.equal(frame.summary.textContent, "");
			assert.equal(frame.links.hidden, true);
		} finally {
			root.remove();
		}
	});

	it("cuts a sentence at the separator every language uses, and keeps a sentence without one whole", () => {
		assert.deepEqual(splitSelectionSummary("74 of 74 replacements selected · 3 heading links to update"), [
			"74 of 74 replacements selected",
			"3 heading links to update",
		]);
		assert.deepEqual(splitSelectionSummary("74 of 74 replacements selected"), [
			"74 of 74 replacements selected",
			"",
		]);
	});

	it("finds two lines in the sentence of every translation, so no language shows it as one", () => {
		const all: [string, string | undefined][] = [
			["en", en["portable.selectionSummary"]],
			...localeEntries().map(([id, table]): [string, string | undefined] => [
				id,
				table["portable.selectionSummary"],
			]),
		];
		// A language that has not translated the sentence yet falls back to English, which is checked too.
		const sentences = all.filter((entry): entry is [string, string] => typeof entry[1] === "string");
		assert.ok(sentences.length > 30, "English and every language");
		for (const [id, sentence] of sentences) {
			const [replacements, links] = splitSelectionSummary(sentence);
			assert.ok(
				replacements.length > 0 && links.length > 0,
				`${id}: "${sentence}" has no " · " between its two halves`,
			);
			assert.ok(
				replacements.includes("{{selected}}") && links.includes("{{links}}"),
				`${id}: the halves hold the right numbers`,
			);
		}
	});
});
