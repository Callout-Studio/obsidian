/**
 * tests/otherAppsNoteCopy.test.ts — the copy of a note for an app that is not
 * Obsidian (`src/manager/otherApps/noteCopy.ts`).
 *
 * The user's text comes first and is not touched. After it comes one line for
 * each callout, which makes a link of it: `[!tip]: #callout:tip+inline "Tip"`.
 *
 * That real Markdown readers make a link of every such line was checked by hand
 * against twelve of them; the repo has none to run here.
 */
import assert from "node:assert";
import { describe, it } from "node:test";
import "./support/fakeDom";
import { DEFAULT_SETTINGS } from "../src/constants";
import { noteCopy } from "../src/manager/otherApps/noteCopy";
import type { PluginSettings } from "../src/types";
import { definition } from "./support/cssInjectorHarness";

const DEFS = [
	definition({ id: "note", displayName: "Note" }),
	definition({ id: "tip", displayName: "Tip", aliases: ["hint", "warning"] }),
	definition({ id: "warning", displayName: "Warning", aliases: ["attention"] }),
	definition({ id: "my idea", displayName: 'A <b>"big"</b> idea & more\\' }),
	definition({ id: "שאלה", displayName: "שאלה" }),
];

function settings(change: (s: PluginSettings) => void = () => {}): PluginSettings {
	const s = structuredClone(DEFAULT_SETTINGS);
	change(s);
	return s;
}

/** The lines that the copy adds to `text`, after checking that the text itself did not change. */
function added(text: string, s = settings()): string[] {
	const copy = noteCopy(text, DEFS, s);
	assert.ok(copy !== null, "no copy was made");
	assert.ok(copy.startsWith(text), "the note's own text changed");
	const rest = copy.slice(text.length);
	assert.match(rest, /\n$/);
	return rest.trim().split(/\r?\n/);
}

describe("a note's copy for other apps — what a callout becomes", () => {
	it("says where the note uses each one", () => {
		assert.deepStrictEqual(added("A [!note] here.\n\n## [!tip] Title\n\n> [!warning] Title\n> Body\n"), [
			'[!note]: #callout:note+inline "Note"',
			'[!tip]: #callout:tip+heading "Tip"',
			'[!warning]: #callout:warning+block "Warning"',
		]);
	});

	it("says it once for a callout that is used in several places", () => {
		assert.deepStrictEqual(added("A [!tip] here.\n\n# [!tip] Title\n\n> [!TIP] Title\n"), [
			'[!tip]: #callout:tip+heading+block "Tip"',
		]);
	});

	it("asks for the name where the callout has no title of its own", () => {
		assert.deepStrictEqual(added("# [!note]\n\n> [!tip]\n> Body\n\n> [!warning]-\n> Body\n"), [
			'[!note]: #callout:note+heading-name "Note"',
			'[!tip]: #callout:tip+block-name "Tip"',
			'[!warning]: #callout:warning+block-name "Warning"',
		]);
	});

	it("asks for no name if one of its headings, or quotes, has a title", () => {
		assert.deepStrictEqual(added("# [!note]\n\n# [!note] Title\n\n> [!tip]\n\n> [!tip]+ Title\n"), [
			'[!note]: #callout:note+heading "Note"',
			'[!tip]: #callout:tip+block "Tip"',
		]);
	});

	it("gives an alias the callout's own ID, and the name that Obsidian shows for it", () => {
		assert.deepStrictEqual(added("[!hint] and [!attention]"), [
			'[!hint]: #callout:tip+inline "Hint"',
			'[!attention]: #callout:warning+inline "Attention"',
		]);
	});

	it("takes a callout's own ID before another callout's alias", () => {
		assert.deepStrictEqual(added("[!warning]"), ['[!warning]: #callout:warning+inline "Warning"']);
	});

	it("keeps the word of a callout that nobody defined", () => {
		assert.deepStrictEqual(added("[!Something New]"), [
			'[!Something New]: #callout:something-new+inline "Something New"',
		]);
	});

	it("writes an ID that is not in simple letters as codes, and says that a name is read from right to left", () => {
		assert.deepStrictEqual(added("[!שאלה]"), ['[!שאלה]: #callout:.05e9.05d0.05dc.05d4+inline+rtl "שאלה"']);
	});

	it("takes two spellings of one callout together, and gives each its line", () => {
		const address = "#callout:tip+heading";
		assert.deepStrictEqual(added("A [!tip ] here.\n\n# [!tip] Title\n"), [
			`[!tip ]: ${address} "Tip"`,
			`[!tip]: ${address} "Tip"`,
		]);
	});

	it("gives a no-break space a line of its own, because not every app takes it for a space", () => {
		const lines = added("[!my idea] and [!my\u00a0idea]").map((line) => line.split(": ")[0]);
		assert.deepStrictEqual(lines, ["[!my idea]", "[!my\u00a0idea]"]);
	});

	it("leaves out a word that Markdown cannot read as a label, which would spoil the lines after it", () => {
		const long = `[!${"a".repeat(1000)}]`;
		assert.deepStrictEqual(added(`Use [!a\\] and ${long} here.\n\n# [!tip] Title\n`), [
			'[!tip]: #callout:tip+heading "Tip"',
		]);
	});

	it("writes the marks that mean something in a link title as entities", () => {
		assert.deepStrictEqual(added("[!my idea]"), [
			'[!my idea]: #callout:my-idea+inline "A &#60;b&#62;&#34;big&#34;&#60;/b&#62; idea &#38; more&#92;"',
		]);
	});

	it("says which colour the metadata names, and nothing for another word", () => {
		assert.deepStrictEqual(added("[!note|pink] [!note|wide]"), [
			'[!note|pink]: #callout:note+inline=pink "Note"',
			'[!note|wide]: #callout:note+inline "Note"',
		]);
		const off = settings((s) => (s.metadataColors.enabled = false));
		assert.deepStrictEqual(added("[!note|pink]", off), ['[!note|pink]: #callout:note+inline "Note"']);
	});

	it("writes a callout of a table with its backslash and without it", () => {
		assert.deepStrictEqual(added("| a |\n|---|\n| [!note\\|pink] |\n"), [
			'[!note\\|pink]: #callout:note+inline=pink "Note"',
			'[!note|pink]: #callout:note+inline=pink "Note"',
		]);
	});
});

describe("a note's copy for other apps — what is not a callout", () => {
	it("makes no copy of a note without callouts", () => {
		for (const text of ["", "Text.\n", "`[!tip]`\n", "```\n> [!tip]\n```\n", "<!-- [!tip] -->\n"]) {
			assert.strictEqual(noteCopy(text, DEFS, settings()), null, JSON.stringify(text));
		}
	});

	it("leaves out a callout in the braces of another one, and one whose braces are still open", () => {
		const text = "[!note]{about [!tip] too} and [!warning]{not yet\n";
		assert.deepStrictEqual(added(text), ['[!note]: #callout:note+inline "Note"']);
	});

	it("leaves out a form that is turned off in Obsidian, and not block callouts", () => {
		const text = "A [!note] here.\n\n## [!tip] Title\n\n> [!warning] Title\n";
		const off = settings((s) => {
			s.headingCallouts.enabled = false;
			s.inlineCallouts.enabled = false;
		});
		assert.deepStrictEqual(added(text, off), ['[!warning]: #callout:warning+block "Warning"']);
	});
});

describe("a note's copy for other apps — where the lines go", () => {
	const LINE = '[!tip]: #callout:tip+inline "Tip"';

	it("leaves one empty line before them, however the note ends", () => {
		for (const end of ["", "\n", "\n\n"]) {
			assert.strictEqual(noteCopy(`[!tip]${end}`, DEFS, settings()), `[!tip]\n\n${LINE}\n`);
		}
		assert.strictEqual(noteCopy("[!tip]\n\n\n", DEFS, settings()), `[!tip]\n\n\n${LINE}\n`);
	});

	it("ends its lines as the note does", () => {
		assert.strictEqual(
			noteCopy("[!tip]\r\n[!note]\r\n", DEFS, settings()),
			`[!tip]\r\n[!note]\r\n\r\n${LINE}\r\n[!note]: #callout:note+inline "Note"\r\n`,
		);
	});

	it("first closes a code block or a comment that the note left open", () => {
		assert.deepStrictEqual(added("[!tip]\n\n```js\ncode"), ["``````", "", LINE]);
		assert.deepStrictEqual(added("[!tip]\n\n~~~\ncode\n"), ["~~~~~~", "", LINE]);
		assert.deepStrictEqual(added("[!tip]\n\n<!-- comment\n"), ["-->", "", LINE]);
	});

	it("closes nothing that it cannot close", () => {
		assert.deepStrictEqual(added("[!tip]\n\n$$\nx\n"), [LINE]);
	});

	it("adds nothing new to the meaning of a copy that is copied again", () => {
		const once = noteCopy("# [!tip] Title\n", DEFS, settings()) ?? "";
		const twice = noteCopy(once, DEFS, settings()) ?? "";
		// The first line for a callout is the one that counts in Markdown.
		assert.ok(twice.startsWith(once));
	});
});

describe("a note's copy for other apps — the words that lay a callout out", () => {
	it("says them, and with a colour before the colour", () => {
		assert.deepStrictEqual(added("[!note|hide-title] [!note|pink HIDE-ICON] [!note|end-icon]"), [
			'[!note|hide-title]: #callout:note+inline+hide-title "Note"',
			'[!note|pink HIDE-ICON]: #callout:note+inline+hide-icon=pink "Note"',
			'[!note|end-icon]: #callout:note+inline+end-icon "Note"',
		]);
	});

	it("says that a heading, or a box, has no title to show", () => {
		assert.deepStrictEqual(added("# [!note|hide-title] Title\n\n> [!tip|hide-title]- Title\n> Body\n"), [
			'[!note|hide-title]: #callout:note+heading-untitled+hide-title "Note"',
			'[!tip|hide-title]: #callout:tip+block-untitled+hide-title "Tip"',
		]);
	});

	it("says when an empty line follows the title that is hidden", () => {
		assert.deepStrictEqual(added("> > [!tip|hide-title] Title\n> >\n> > Body\n"), [
			'[!tip|hide-title]: #callout:tip+block-untitled-apart+hide-title "Tip"',
		]);
	});

	it("keeps the title of a box that has nothing else", () => {
		for (const note of ["> [!tip|hide-title] Title\n", "> [!tip|hide-title] Title\n>\n\nText\n"]) {
			assert.deepStrictEqual(added(note), ['[!tip|hide-title]: #callout:tip+block+hide-title "Tip"'], note);
		}
		assert.deepStrictEqual(added("> [!tip|hide-title]\n"), [
			'[!tip|hide-title]: #callout:tip+block-name+hide-title "Tip"',
		]);
		// One line stands for both of them, and neither may be left empty.
		assert.deepStrictEqual(added("> [!tip|hide-title] One\n> Body\n\n> [!tip|hide-title] Two\n"), [
			'[!tip|hide-title]: #callout:tip+block+hide-title "Tip"',
		]);
	});

	it("keeps the name, or the title, where no icon is left", () => {
		assert.deepStrictEqual(added("[!note|hide-title hide-icon]\n\n# [!tip|hide-title hide-icon] Title\n"), [
			'[!note|hide-title hide-icon]: #callout:note+inline+hide-icon "Note"',
			'[!tip|hide-title hide-icon]: #callout:tip+heading+hide-icon "Tip"',
		]);
		const bare = [definition({ id: "bare", displayName: "Bare", hideIcon: true })];
		const copy = noteCopy("[!bare|hide-title] [!bare|end-icon]\n\n> [!other|hide-title]\n> Body\n", bare, {
			...settings(),
			fallbackCalloutId: "bare",
		});
		assert.deepStrictEqual(copy?.trim().split("\n").slice(-3), [
			'[!bare|hide-title]: #callout:bare+inline "Bare"',
			'[!bare|end-icon]: #callout:bare+inline "Bare"',
			'[!other|hide-title]: #callout:other+block-untitled "other"',
		]);
	});

	it("still hides the title of a box whose icon is hidden too", () => {
		assert.deepStrictEqual(added("> [!tip|hide-title hide-icon] Title\n> Body\n"), [
			'[!tip|hide-title hide-icon]: #callout:tip+block-untitled+hide-icon "Tip"',
		]);
	});

	it("says which way the line beside the icon is read", () => {
		assert.deepStrictEqual(added("# [!note|end-icon] כותרת\n\n> [!tip|hide-title] Title\n> תוכן\n"), [
			'[!note|end-icon]: #callout:note+heading+end-icon+line-rtl "Note"',
			'[!tip|hide-title]: #callout:tip+block-untitled+hide-title+line-rtl "Tip"',
		]);
		assert.deepStrictEqual(added("# [!note|hide-title] כותרת\n"), [
			'[!note|hide-title]: #callout:note+heading-untitled+hide-title+line-rtl "Note"',
		]);
		assert.deepStrictEqual(added("# [!note] כותרת\n"), ['[!note]: #callout:note+heading "Note"']);
	});
});
