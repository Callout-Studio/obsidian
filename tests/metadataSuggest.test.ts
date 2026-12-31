/**
 * tests/metadataSuggest.test.ts — the dropdown after `[!type|`, and the two
 * new ways into it from the type dropdown (Tab and `|`).
 *
 * What the user sees, in three layers (how a row is drawn is in
 * e2e/stories/autocomplete.e2e.ts and themes.e2e.ts):
 *
 * 1. **Which rows, in which order** (`buildMetadataSuggestions`) — colours
 *    first until one is named, then the styling's own words first and every
 *    colour a replacement; words that could not work where the cursor is are
 *    not offered; **Done** on an empty word after a separator; **Use "…"**
 *    for a word nothing matches.
 * 2. **What a pick writes** (`applyMetadataPick`) — a colour swaps the one
 *    already there instead of stacking a second; a word a theme matches with
 *    `~=` gets spaces around it, because a `|` hides it from that operator.
 * 3. **The keys and the landing** (`CalloutMetadataSuggest`, `AutoComplete`)
 *    — Tab stays in the brackets and the dropdown does not re-offer the word
 *    it just wrote; Enter finishes the header exactly as Enter on a type does.
 */
import assert from "node:assert";
import { describe, it } from "node:test";
// Listed first: importing it installs the DOM globals (see fakeDom.ts).
import {
	applyMetadataPick,
	buildMetadataSuggestions,
	metadataRowHeadings,
	slotAt,
	type MetadataSuggestion,
	type SuggestionInput,
} from "../src/editor/metadataSuggestions";
import { metadataColorEntries } from "../src/utils/calloutMetadata";
import { LAYOUT_WORDS } from "../src/utils/metadataLayout";
import type { ThemeMetadataWord } from "../src/manager/theme/themeMetadataScan";
import type { CustomPalette } from "../src/types";

/* -------------------------------------------------------------------------- */
/* Layer 1 — the rows                                                         */
/* -------------------------------------------------------------------------- */

const palette = (name: string): CustomPalette => ({
	id: `cp-${name}`,
	name,
	colorLight: "#aa0000",
	colorDark: "#ff5555",
	bgColorLight: "#ffeeee",
	bgColorDark: "#331111",
	textColorLight: "#111111",
	textColorDark: "#eeeeee",
});

const word = (
	w: string,
	placement: ThemeMetadataWord["placement"] = "anywhere",
	guards: ThemeMetadataWord["guards"] = null,
): ThemeMetadataWord => ({ word: w, placement, guards });

/** `metadata` with `⎸` at the cursor → the rows. */
function rows(
	metadata: string,
	opts: {
		palettes?: CustomPalette[];
		words?: ThemeMetadataWord[];
		calloutId?: string;
		themeOwned?: boolean;
		/** Who the layout words are offered to; none are, unless a suite asks. */
		layout?: SuggestionInput["layout"];
	} = {},
): MetadataSuggestion[] {
	const cursor = metadata.indexOf("⎸");
	return buildMetadataSuggestions({
		slot: slotAt(metadata.replace("⎸", ""), cursor),
		calloutId: opts.calloutId ?? "mark",
		themeOwned: opts.themeOwned ?? false,
		colors: metadataColorEntries(opts.palettes ?? []),
		layout: opts.layout ?? null,
		sources: opts.words ? [{ label: "Fixture theme", origin: "theme", words: opts.words }] : [],
		locale: "en",
	});
}

/** A row as one short string, for readable assertions. */
const label = (r: MetadataSuggestion): string => {
	switch (r.kind) {
		case "finish":
			return "<done>";
		case "typed":
			return `<use ${r.text}>`;
		case "theme":
			return `theme:${r.word.word}`;
		case "layout":
			return `layout:${r.word}`;
		case "color":
			return `${r.entry.key}${r.replaces ? `>${r.replaces.text}` : ""}`;
	}
};
const labels = (rs: MetadataSuggestion[]): string[] => rs.map(label);

describe("buildMetadataSuggestions — rows and their order", () => {
	it("right after the first pipe: every colour A→Z, palettes among them, no Done", () => {
		const got = labels(rows("⎸", { palettes: [palette("Zebra"), palette("Comic Red")] }));
		assert.deepStrictEqual(
			got,
			[...got].sort((a, b) => a.localeCompare(b, "en")),
		);
		assert.ok(got.indexOf("blue") < got.indexOf("comic-red"), "a palette is not put first");
		assert.ok(got.indexOf("comic-red") < got.indexOf("zebra"));
		assert.ok(!got.includes("<done>"));
	});

	it("sorts by how well a row matches before A→Z", () => {
		const got = labels(rows("re⎸"));
		assert.ok(got.indexOf("red") < got.indexOf("green"), "a prefix match leads");
	});

	it("sorts each source's words A→Z on their own, never together", () => {
		const got = buildMetadataSuggestions({
			slot: slotAt("", 0),
			calloutId: "mark",
			themeOwned: true,
			colors: [],
			layout: null,
			sources: [
				{ label: "Theme", origin: "theme", words: [word("zeta"), word("alpha")] },
				{ label: "Snippet", origin: "snippet", words: [word("mid"), word("beta")] },
			],
			locale: "en",
		});
		assert.deepStrictEqual(labels(got), ["theme:alpha", "theme:zeta", "theme:beta", "theme:mid"]);
	});

	it("after a separator: Done comes first", () => {
		assert.strictEqual(labels(rows("wide ⎸"))[0], "<done>");
		assert.strictEqual(labels(rows("wide|⎸"))[0], "<done>");
	});

	it("a typed alias finds its preset and needs no Use row", () => {
		const got = rows("grey⎸");
		const first = got[0];
		assert.ok(first?.kind === "color" && first.entry.key === "gray");
		assert.strictEqual(first.viaAlias, "grey");
		assert.ok(!labels(got).includes("<use grey>"));
	});

	it("Obsidian's own colour names are rows of their own, not aliases", () => {
		for (const name of ["purple", "pink", "yellow"]) {
			const first = rows(`${name}⎸`)[0];
			assert.ok(first?.kind === "color" && first.entry.key === name, name);
			assert.strictEqual(first.viaAlias, null, name);
		}
	});

	it("a word nothing matches gets a Use row", () => {
		assert.deepStrictEqual(labels(rows("zz9⎸")), ["<use zz9>"]);
	});

	it("the Use row is always last", () => {
		// Even when `50` only turns up inside `width-50`.
		assert.deepStrictEqual(labels(rows("50⎸", { words: [word("width-50")] })), ["theme:width-50", "<use 50>"]);
		assert.deepStrictEqual(labels(rows("wid⎸", { words: [word("width-50")] })), ["theme:width-50", "<use wid>"]);
	});

	it("once a colour is named, the styling's words lead and colours replace it", () => {
		const got = labels(rows("pink ⎸", { words: [word("wide")] }));
		assert.deepStrictEqual(got.slice(0, 2), ["<done>", "theme:wide"]);
		assert.ok(got.includes("purple>pink"));
		assert.ok(!got.some((l) => l.split(">")[0] === "pink"), "the colour already there is not offered");
	});

	it("offers no colour where the callout is drawn as plain text", () => {
		const got = labels(rows("⎸", { themeOwned: true, words: [word("wide")] }));
		assert.deepStrictEqual(got, ["theme:wide"]);
	});

	it("hides words that could not work where the cursor is", () => {
		const words = [
			word("solo", "alone"),
			word("lead", "first"),
			word("kin", "alone", [{ op: "", value: "kith" }]),
			word("wide", "spaced"),
		];
		assert.deepStrictEqual(labels(rows("⎸", { words, themeOwned: true })), [
			"theme:lead",
			"theme:solo",
			"theme:wide",
		]);
		assert.deepStrictEqual(labels(rows("x ⎸", { words, themeOwned: true })), ["<done>", "theme:wide"]);
		assert.ok(labels(rows("⎸", { words, calloutId: "kith", themeOwned: true })).includes("theme:kin"));
	});

	it("does not offer a word already in the metadata", () => {
		assert.ok(!labels(rows("wide ⎸", { words: [word("wide")], themeOwned: true })).includes("theme:wide"));
	});

	it("says when the theme also reacts to a colour word, and drops the duplicate row", () => {
		const got = rows("re⎸", { words: [word("red", "spaced")] });
		const red = got.find((r) => r.kind === "color" && r.entry.key === "red");
		assert.ok(red?.kind === "color" && red.themeAlso);
		assert.ok(!labels(got).includes("theme:red"));
	});

	it("a word the theme takes only whole does not react to a longer colour name", () => {
		const alsoTheme = (placement: ThemeMetadataWord["placement"]): boolean => {
			const row = rows("dark⎸", { palettes: [palette("Dark Red")], words: [word("red", placement)] })[0];
			return row?.kind === "color" && row.entry.key === "dark-red" && Boolean(row.themeAlso);
		};
		assert.strictEqual(alsoTheme("anywhere"), true);
		assert.strictEqual(alsoTheme("spaced"), false);
	});

	it("forgives a name's joints: no dash, an underscore", () => {
		const palettes = [palette("Comic Red")];
		assert.strictEqual(labels(rows("comicr⎸", { palettes }))[0], "comic-red");
		assert.strictEqual(labels(rows("comic_r⎸", { palettes }))[0], "comic-red");
	});

	it("reads a name typed with spaces for its dashes, and puts it first", () => {
		const palettes = [palette("Comic Red")];
		const got = rows("wide comic re⎸", { palettes });
		const first = got[0];
		assert.ok(first?.kind === "color" && first.entry.key === "comic-red");
		assert.strictEqual(first.joinedFrom, 5, "from the start of `comic`");
		// A `|` is a separator the user chose, never read across.
		const piped = rows("comic|re⎸", { palettes }).find((r) => label(r) === "comic-red");
		assert.ok(piped?.kind === "color" && piped.joinedFrom === undefined);
	});

	it("groups the styling's words by where they come from", () => {
		const got = buildMetadataSuggestions({
			slot: slotAt("", 0),
			calloutId: "mark",
			themeOwned: true,
			colors: [],
			layout: null,
			sources: [
				{ label: "Theme", origin: "theme", words: [word("wide"), word("wider")] },
				{ label: "Snippet", origin: "snippet", words: [word("wild")] },
			],
			locale: "en",
		});
		assert.deepStrictEqual(labels(got), ["theme:wide", "theme:wider", "theme:wild"]);
	});
});

describe("buildMetadataSuggestions — the layout words", () => {
	const block = { role: "regular", hasIcon: true, words: LAYOUT_WORDS } as const;
	const layoutOf = (rs: MetadataSuggestion[]): string[] => labels(rs).filter((l) => l.startsWith("layout:"));

	it("are a group of their own, between the colours and everybody else's words", () => {
		const got = labels(rows("⎸", { layout: block, words: [word("wide")] }));
		const at = got.indexOf("layout:end-icon");
		assert.ok(at > 0 && got.indexOf("blue") < at);
		assert.deepStrictEqual(got.slice(at), [
			"layout:end-icon",
			"layout:hide-icon",
			"layout:hide-title",
			"theme:wide",
		]);
	});

	it("lead once a colour is named, since a second colour is only a swap", () => {
		const got = labels(rows("pink ⎸", { layout: block, words: [word("wide")] }));
		assert.deepStrictEqual(got.slice(0, 5), [
			"<done>",
			"layout:end-icon",
			"layout:hide-icon",
			"layout:hide-title",
			"theme:wide",
		]);
	});

	it("are found by any part of the word, and by the word typed with a space", () => {
		assert.deepStrictEqual(layoutOf(rows("icon⎸", { layout: block })), ["layout:end-icon", "layout:hide-icon"]);
		const joined = rows("pink hide ti⎸", { layout: block })[0];
		assert.ok(joined?.kind === "layout" && joined.word === "hide-title");
		assert.deepStrictEqual(applyMetadataPick(slotAt("pink hide ti", 12), joined), {
			metadata: "pink hide-title",
			cursor: 15,
		});
	});

	it("only those that would change something are offered", () => {
		const inline = { role: "inline", hasIcon: true, words: LAYOUT_WORDS } as const;
		assert.deepStrictEqual(layoutOf(rows("hide-title ⎸", { layout: inline })), []);
		assert.deepStrictEqual(layoutOf(rows("hide-title ⎸", { layout: block })), [
			"layout:end-icon",
			"layout:hide-icon",
		]);
		assert.deepStrictEqual(layoutOf(rows("⎸", { layout: { ...block, hasIcon: false } })), ["layout:hide-title"]);
	});

	it("the word being typed is not one of the words already there", () => {
		assert.deepStrictEqual(layoutOf(rows("hide-icon⎸", { layout: block })), ["layout:hide-icon"]);
	});

	it("a word written whole needs no Use row, and a theme's same word no row of its own", () => {
		const got = labels(rows("hide-icon⎸", { layout: block, words: [word("hide-icon")] }));
		assert.deepStrictEqual(got, ["layout:hide-icon"]);
	});

	it("go under a heading of their own", () => {
		const list = rows("⎸", { layout: block });
		const headings = metadataRowHeadings(list);
		const at = list.findIndex((row) => row.kind === "layout");
		assert.deepStrictEqual(headings[at], { kind: "layout" });
		assert.strictEqual(headings[at + 1], null);
	});

	it("a pick beside another word leaves that word alone", () => {
		const row: MetadataSuggestion = { kind: "layout", word: "end-icon" };
		assert.deepStrictEqual(applyMetadataPick(slotAt("pink|e", 6), row), { metadata: "pink|end-icon", cursor: 13 });
	});
});

describe("metadataRowHeadings — a heading over each group, when there are two", () => {
	const names = (rs: MetadataSuggestion[]) =>
		metadataRowHeadings(rs).map((h) => (h === null ? null : h.kind === "source" ? h.label : "Colors"));

	it("heads the colours and the theme's words", () => {
		const got = rows("⎸", { words: [word("wide")] });
		const heads = names(got);
		assert.strictEqual(heads[0], "Colors");
		assert.strictEqual(heads[labels(got).indexOf("theme:wide")], "Fixture theme");
		assert.strictEqual(heads.filter((h) => h !== null).length, 2);
	});

	it("draws none when one group is all there is", () => {
		assert.ok(
			names(rows("⎸")).every((h) => h === null),
			"colours alone, no theme",
		);
		assert.ok(
			names(rows("⎸", { themeOwned: true, words: [word("wide")] })).every((h) => h === null),
			"a theme's words alone",
		);
	});

	it("never heads Done or Use", () => {
		const got = rows("pink ⎸", { words: [word("wide")] });
		assert.strictEqual(names(got)[0], null);
	});
});

/* -------------------------------------------------------------------------- */
/* Layer 2 — what a pick writes                                               */
/* -------------------------------------------------------------------------- */

/** Pick the row labelled `which` in `metadata`; returns the result with `⎸`. */
function pickIn(metadata: string, which: string, words: ThemeMetadataWord[] = []): string {
	const cursor = metadata.indexOf("⎸");
	const slot = slotAt(metadata.replace("⎸", ""), cursor);
	const row = rows(metadata, { words }).find((r) => label(r) === which);
	assert.ok(row, `no row ${which} in ${labels(rows(metadata, { words })).join(", ")}`);
	const edit = applyMetadataPick(slot, row);
	return `${edit.metadata.slice(0, edit.cursor)}⎸${edit.metadata.slice(edit.cursor)}`;
}

describe("applyMetadataPick — the text a pick leaves", () => {
	it("a colour replaces the word under the cursor", () => {
		assert.strictEqual(pickIn("wide pu⎸", "purple"), "wide purple⎸");
		assert.strictEqual(pickIn("pu⎸rp wide", "purple"), "purple⎸ wide");
	});

	it("a colour takes the old colour's place, and the typed word leaves", () => {
		assert.strictEqual(pickIn("pink wide pu⎸", "purple>pink"), "purple⎸ wide");
		assert.strictEqual(pickIn("pu⎸|pink", "purple>pink"), "purple⎸");
		assert.strictEqual(pickIn("pink|⎸", "purple>pink"), "purple⎸");
	});

	it("a spaced word turns a touching | into a space", () => {
		const wide = [word("wide", "spaced")];
		assert.strictEqual(pickIn("pink|wi⎸", "theme:wide", wide), "pink wide⎸");
		assert.strictEqual(pickIn("wi⎸|pink", "theme:wide", wide), "wide⎸ pink");
		// An `anywhere` word keeps the user's separator.
		assert.strictEqual(pickIn("pink|wi⎸", "theme:wide", [word("wide")]), "pink|wide⎸");
	});

	it("Done drops the separator just typed, and nothing else", () => {
		assert.strictEqual(pickIn("pink ⎸", "<done>"), "pink⎸");
		assert.strictEqual(pickIn("pink | ⎸", "<done>"), "pink⎸");
		assert.strictEqual(pickIn("pink ⎸ wide", "<done>"), "pink ⎸ wide");
	});

	it("a name typed with spaces is written whole, with its dashes", () => {
		const palettes = [palette("Comic Red")];
		const cursor = "wide comic re⎸".indexOf("⎸");
		const slot = slotAt("wide comic re", cursor);
		const row = rows("wide comic re⎸", { palettes })[0];
		assert.ok(row);
		const edit = applyMetadataPick(slot, row);
		assert.strictEqual(edit.metadata, "wide comic-red");
		assert.strictEqual(edit.cursor, edit.metadata.length);
		assert.strictEqual(pickIn("c re⎸", "theme:c-red", [word("c-red", "spaced")]), "c-red⎸");
	});

	it("Use keeps the word exactly as typed", () => {
		assert.strictEqual(pickIn("50|zz9⎸", "<use zz9>"), "50|zz9⎸");
	});
});

const key = (k: string): KeyboardEvent =>
	new (
		globalThis as unknown as {
			KeyboardEvent: new (t: string, i: { key: string }) => KeyboardEvent;
		}
	).KeyboardEvent("keydown", { key: k });
