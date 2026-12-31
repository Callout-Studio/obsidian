/**
 * tests/metadataLayout.test.ts — the three words that lay out one callout,
 * `hide-title`, `hide-icon` and `end-icon`: which of them a callout names, whose
 * they are, and which the menu after `|` offers.
 */
import assert from "node:assert";
import { describe, it } from "node:test";
import { metadataColorEntries, paletteMetadataKey } from "../src/utils/calloutMetadata";
import { LAYOUT_WORDS, layoutWordsBeside, namedLayoutWords, usefulLayoutWords } from "../src/utils/metadataLayout";
import type { CustomPalette } from "../src/types";

describe("namedLayoutWords", () => {
	const cases: Record<string, string[]> = {
		"hide-title": ["hide-title"],
		"HIDE-TITLE pink": ["hide-title"],
		"end-icon|hide-title": ["hide-title", "end-icon"],
		"pink | hide-icon wide": ["hide-icon"],
		"hide-titles no-hide-icon end_icon": [],
		"hide-title,hide-icon": [],
		"": [],
	};
	for (const [metadata, expected] of Object.entries(cases)) {
		it(JSON.stringify(metadata), () => assert.deepStrictEqual(namedLayoutWords(metadata), expected));
	}

	it("says only the words that are the plugin's here", () => {
		assert.deepStrictEqual(namedLayoutWords("hide-title hide-icon", ["hide-icon"]), ["hide-icon"]);
	});
});

describe("whose a layout word is", () => {
	it("a snippet's, when the snippet styles it", () => {
		assert.deepStrictEqual(layoutWordsBeside(new Set()), LAYOUT_WORDS);
		assert.deepStrictEqual(layoutWordsBeside(new Set(["hide-icon", "red"])), ["hide-title", "end-icon"]);
	});

	it("never a saved palette's: one named so has no word", () => {
		assert.strictEqual(paletteMetadataKey("Hide icon"), "");
		assert.strictEqual(paletteMetadataKey("Hide icons"), "hide-icons");
		const palette = { id: "p", name: "End Icon", colorLight: "#aa0000", colorDark: "#aa0000" } as CustomPalette;
		assert.ok(!metadataColorEntries([palette]).some((entry) => entry.palette.group === "custom"));
	});
});

describe("usefulLayoutWords — only words that would change something", () => {
	const useful = (role: "regular" | "heading" | "inline", metadata: string, hasIcon = true): readonly string[] =>
		usefulLayoutWords(role, metadata, hasIcon, LAYOUT_WORDS);

	it("all three on a callout with an icon and none of them", () => {
		for (const role of ["regular", "heading", "inline"] as const) {
			assert.deepStrictEqual(useful(role, "pink"), LAYOUT_WORDS);
		}
	});

	it("never one that is there already", () => {
		assert.ok(!useful("regular", "END-ICON").includes("end-icon"));
	});

	it("without an icon, nothing hides or moves one, and only a block can lose its title", () => {
		assert.deepStrictEqual(useful("regular", "", false), ["hide-title"]);
		assert.deepStrictEqual(useful("regular", "hide-icon"), ["hide-title"]);
		for (const role of ["heading", "inline"] as const) {
			assert.deepStrictEqual(useful(role, "", false), []);
			assert.deepStrictEqual(useful(role, "hide-icon"), []);
		}
	});

	it("beside hide-title: a block can lose the icon too, and a pill has nowhere to move it", () => {
		assert.deepStrictEqual(useful("regular", "hide-title"), ["hide-icon", "end-icon"]);
		assert.deepStrictEqual(useful("heading", "hide-title"), ["end-icon"]);
		assert.deepStrictEqual(useful("inline", "hide-title"), []);
	});

	it("beside end-icon", () => {
		assert.deepStrictEqual(useful("regular", "end-icon"), ["hide-title", "hide-icon"]);
		assert.deepStrictEqual(useful("heading", "end-icon"), ["hide-title", "hide-icon"]);
	});
});
