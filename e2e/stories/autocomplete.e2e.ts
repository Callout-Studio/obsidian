/**
 * e2e/stories/autocomplete.e2e.ts — the lists that open while a callout is typed:
 * the callouts after `[!`, and the colours after `|`.
 *
 * In the tables, a row is what is typed: the text that is there, the words, and the
 * keys that choose. Beside it is the note afterwards. `‸` is the cursor.
 */
import { $, browser } from "@wdio/globals";
import { Key } from "webdriverio";
import { addCallouts, ownCallout } from "../support/callouts";
import { readDrawn } from "../support/drawing";
import { closeWelcome } from "../support/firstLaunch";
import { readWriting, writeAt } from "../support/notes";
import { saveCallout } from "../support/calloutEditor";
import { runFromPalette } from "../support/palette";
import { closeSettings, openPage, openSettings, pressSwitch } from "../support/settingsScreen";
import {
	eventually,
	eventuallyEach,
	pasteInField,
	press,
	readTexts,
	settled,
	story,
	text,
	typeInto,
} from "../support/story";

const KEYS: Record<string, string> = { "⏎": Key.Enter, "⇥": Key.Tab, "⎋": Key.Escape };

const readRows = (): Promise<string[]> => readDrawn(".suggestion-item");
const create = (name: string): string => text("autocomplete.createNew", { name });

async function type(start: string, words: string): Promise<void> {
	await writeAt(start);
	await browser.keys([...words]);
}

async function typeRow(row: string): Promise<() => Promise<string>> {
	const [start = "", words = "", keys = ""] = row.split(" + ");
	await type(start, words);
	await settled(readRows);
	for (const key of keys) await browser.keys(KEYS[key] ?? key);
	return readWriting;
}

const BLOCK = {
	"‸ + > [!warn + ⏎": "> [!warning] Warning\n> ‸",
	"‸ + > [!quiet + ⏎": "> [!quiet] Library Voice\n> ‸",
	"> ‸ + > [!warn + ⏎": "> > [!warning] Warning\n> > ‸",
	"‸\nnext + > [!warn + ⏎": "> [!warning] Warning\n> ‸\nnext",
	// Typed with an alias, it keeps the alias. Found by its name, it is written with its ID.
	"‸ + > [!atten + ⏎": "> [!attention] Attention\n> ‸",
	"‸ + > [!voice + ⏎": "> [!quiet] Library Voice\n> ‸",
	"‸ + - > [!warn + ⏎": "- > [!warning] Warning\n  > ‸",
	"> 1. ‸ + > [!warn + ⏎": "> 1. > [!warning] Warning\n>    > ‸",
	// Only the type changes: a title of the user's own stays, and one that named the old type goes.
	"> [!warn‸]- Mine\n> text + i + ⏎": "> [!warning] Mine‸\n> text",
	"> [!warn‸] Note\n> text + i + ⏎": "> [!warning] Warning‸\n> text",
	"> [!warn‸] Attention\n> text + i + ⏎": "> [!warning] Warning‸\n> text",
	"> [!warn‸|pink] Mine\n> text + i + ⏎": "> [!warning|pink] Mine‸\n> text",
};

const HEADING = {
	"‸ + ## [!warn + ⏎": "## [!warning]\n‸",
	"## [!warn‸] Mine\ntext + i + ⏎": "## [!warning] Mine‸\ntext",
	"## [!warn‸] - dash + i + ⏎": "## [!warning] - dash‸",
	"### [!warn‸|pink] + i + ⏎": "### [!warning|pink]\n‸",
};

const INLINE = {
	"‸ + see [!warn + ⏎": "see [!warning] ‸",
	"see ‸ now + [!warn + ⏎": "see [!warning] ‸now",
	"‸ + [!warn + ⏎": "[!warning] ‸",
	"a [!warn‸]{x} b + i + ⏎": "a [!warning]{x}‸ b",
	// Obsidian draws a block callout only on the first line of a quote.
	"> a\n> ‸ + [!warn + ⏎": "> a\n> [!warning] ‸",
};

/** Tab stays in the brackets, `|` goes on to the colours, and Escape leaves everything. */
const OTHER_KEYS = {
	"‸ + > [!warn + ⇥": "> [!warning‸]",
	"‸ + see [!warn + ⇥": "see [!warning‸]",
	"‸ + > [!warn + |": "> [!warning|‸]",
	"‸ + > [!warn + ⎋": "> [!warn‸]",
	// What already stands after the type stays: the metadata, the fold mark, the title.
	"> [!warn‸|pink]- Mine + i + ⇥": "> [!warning|pink‸]- Mine",
	"> [!warn‸|pink] Mine + i + |": "> [!warning|‸pink] Mine",
	// Not closed yet: no bracket is added.
	"see [!warn‸ + i + ⇥": "see [!warning‸",
	// A name of the user's own that starts like a known one is not completed.
	"‸ + > [!warning2 + |": "> [!warning2|‸]",
};

const METADATA = {
	"‸ + > [!warning|pi + ⏎": "> [!warning|pink] Warning\n> ‸",
	"‸ + ## [!warning|pi + ⏎": "## [!warning|pink]\n‸",
	"‸ + see [!warning|pi + ⏎": "see [!warning|pink] ‸",
	"‸ + > [!warning|pi + ⇥": "> [!warning|pink‸]",
	// One callout has one colour: the new one takes the old one's place.
	"> [!warning|pink ‸] Mine + te + ⏎": "> [!warning|teal] Mine‸",
	// A word for the layout goes beside the colour.
	"> [!warning|pink ‸] Mine + end + ⏎": "> [!warning|pink end-icon] Mine‸",
	"‸ + see [!warning|hide-t + ⏎": "see [!warning|hide-title] ‸",
	"‸ + > [!warning|wide + ⏎": "> [!warning|wide] Warning\n> ‸",
};

story("The lists that open while a callout is typed", () => {
	it("offers every callout, then the ones that match, and says what each is", async () => {
		await closeWelcome();
		await addCallouts(ownCallout("quiet", "Library Voice", ["shh"]));
		await type("‸", "> [!");
		await eventually(async () => (await readRows()).length, 13 + 1 + 1);
		await browser.keys([..."warn"]);
		await eventually(readRows, ["Warningwarning", create("warn")]);
		await type("‸", "> [!voice");
		await eventually(readRows, ["📌Library Voicequiet, shh", create("voice")]);
		await type("‸", "> [!shh");
		await eventually(readRows, ["📌Library Voiceshh"]);
	});

	it("writes a block callout", () => eventuallyEach(BLOCK, typeRow));
	it("writes a heading callout", () => eventuallyEach(HEADING, typeRow));
	it("writes an inline callout", () => eventuallyEach(INLINE, typeRow));
	it("has a key for each way on", () => eventuallyEach(OTHER_KEYS, typeRow));

	it("offers colours after |, and words of the user's own", async () => {
		await type("‸", "> [!warning|");
		await eventually(async () => (await readRows()).slice(0, 3), ["blue", "brown", "coral"]);
		await browser.keys([..."pin"]);
		await eventually(readRows, ["pink", text("metadataSuggest.useTyped", { text: "pin" })]);
		await type("> [!warning|pink‸]", " ");
		await eventually(async () => (await readRows())[0], text("metadataSuggest.finish"));
	});

	it("writes a colour", () => eventuallyEach(METADATA, typeRow));

	it("puts a quickly typed | where it was typed, not where the list was", async () => {
		await type("‸", "> [!warning|x");
		await eventually(readWriting, "> [!warning|x‸]");
	});

	it("stays shut where nothing is a callout", async () => {
		for (const [start, words] of [
			["`‸`", "[!warn"],
			["```\n‸\n```", "> [!warn"],
			["\\‸", "[!warn"],
			["%%\n‸\n%%", "[!warn"],
		] as const) {
			await type(start, words);
			await eventually(async () => (await readWriting()).includes("[!warn‸"), true);
			await eventually(readRows, []);
		}
	});

	it("makes a callout from what was typed, and writes it", async () => {
		await type("‸", "> [!recipe");
		await press($(".suggestion-item"));
		await saveCallout();
		await eventually(readWriting, "> [!recipe] recipe\n> ‸");
	});

	it("opens only the lists that are switched on, and has the user's own words", async () => {
		await openSettings();
		await openPage(text("settings.autocompleteAndMetadata"));
		await typeInto($(`[placeholder="${text("settings.metadataWordsPlaceholder")}"]`), "wide");
		await browser.keys(Key.Enter);
		// A space ends a word, and pasted text is as many words as it holds.
		await browser.keys([..."tall "]);
		await pasteInField("50, center|wide");
		await eventually(() => readTexts(".cs-tag-chip-text"), ["wide", "tall", "50", "center"]);
		await pressSwitch(text("settings.calloutAutocomplete"));
		await closeSettings();

		await type("‸", "> [!warn");
		await eventually(readWriting, "> [!warn‸]");
		await eventually(readRows, []);
		// The command asks for the list, so there it still opens.
		await writeAt("‸");
		await runFromPalette(text("cmd.insertEmptyCallout"));
		await eventually(async () => (await readRows()).length > 0, true);
		await browser.keys([..."warn"]);
		await eventually(async () => (await readRows())[0], "Warningwarning");
		await type("‸", "> [!warning|wid");
		await eventually(async () => (await readRows())[0], "wide");

		await openSettings();
		await openPage(text("settings.autocompleteAndMetadata"));
		await pressSwitch(text("settings.calloutAutocomplete"));
		await pressSwitch(text("settings.metadataAutocomplete"));
		await closeSettings();
		await type("‸", "> [!warning|wid");
		await eventually(readWriting, "> [!warning|wid‸]");
		await eventually(readRows, []);
		await type("‸", "> [!warn");
		await eventually(readRows, ["Warningwarning", create("warn")]);
	});
});
