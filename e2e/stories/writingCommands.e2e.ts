/**
 * e2e/stories/writingCommands.e2e.ts — Wrap in callout, Insert empty callout and
 * Unwrap from callout: what each writes, for every place the cursor can be in.
 *
 * In the tables, `‸` is the cursor, and two of them are around a selection. After
 * Wrap and Insert the cursor is after `[!`, where the list of callouts opens. A block
 * callout gets its `]` with the type that is chosen there.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { Key } from "webdriverio";
import { closeWelcome } from "../support/firstLaunch";
import { inNote, openNote, readSource, readWriting, showNote, undo, writeAt } from "../support/notes";
import { noticeSays } from "../support/notices";
import { readPalette, runFromPalette } from "../support/palette";
import { type FormSwitch, switchForm } from "../support/pluginSettings";
import { eventually, eventuallyEach, story, text } from "../support/story";

const WRAP = {
	// A heading becomes a heading callout, wherever the cursor is in it.
	"## My ‸title\nbody": "## [!‸] My title\nbody",
	"‸## My title‸": "## [!‸] My title",
	"#‸# My‸ title": "## [!‸] My title",
	"## ‸My title‸ ##": "## [!‸] My title ##",
	"## ‸": "## [!‸]",
	// Part of a line becomes an inline callout, without the spaces around it.
	"Some ‸text‸ here": "Some [!‸]{text} here",
	"Some‸ text ‸here": "Some [!‸]{text} here",
	"## My ‸title‸ here": "## My [!‸]{title} here",
	"## [!tip] My ‸title‸": "## [!tip] My [!‸]{title}",
	"- an ‸item‸ here": "- an [!‸]{item} here",
	"> [!tip]\n> Some ‸text‸": "> [!tip]\n> Some [!‸]{text}",
	"a ‸`code`‸ b": "a [!‸]{`code`} b",
	// At the start of a title it would be the heading's own callout.
	"## ‸My‸ title": "## [!‸] My title",
};

/** Whole lines, and every place where an inline callout would not work. */
const WRAP_BLOCK = {
	"‸Some text here‸": "> [!‸\n> Some text here",
	"Some ‸text": "> [!‸\n> Some text",
	"one ‸line\nand‸ two": "> [!‸\n> one line\n> and two",
	"above\n\n- one\n- ‸two\n\nbelow": "above\n\n> [!‸\n> - one\n> - two\n\nbelow",
	"‸## Head\ntext‸": "> [!‸\n> ## Head\n> text",
	"a\n‸\nb": "a\n\n> [!‸\n>\n\nb",
	"a `co‸de‸` b": "> [!‸\n> a `code` b",
	"```\nsome ‸code‸\n```": "> [!‸\n> ```\n> some code\n> ```",
	"see [[No‸te‸]] here": "> [!‸\n> see [[Note]] here",
	"a ‸{b‸ c": "> [!‸\n> a {b c",
	// In a callout it is one level deeper, and on the first line it is around the whole.
	"> [!tip] T\n> Some ‸text": "> [!tip] T\n> > [!‸\n> > Some text",
	"> [!tip] My ‸title‸\n> body": "> [!‸\n> > [!tip] My title\n> > body",
};

const INSERT = {
	"a\n\n‸\n\nb": "a\n\n> [!‸\n\nb",
	"## ‸My title": "## [!‸] My title",
	"#‸# My title": "## [!‸] My title",
	"Some te‸xt": "Some te[!‸]xt",
	"Some ‸text‸": "Some text[!‸]",
	"## My ti‸tle": "## My ti[!‸]tle",
	"- [ ] ‸task": "- [ ] [!‸]task",
	"a `code`‸ b": "a `code`[!‸] b",
	// No inline callout can stand here, so a block callout comes below.
	"a `co‸de` b": "a `code` b\n\n> [!‸",
	"a ‸{x} b": "a {x} b\n\n> [!‸",
};

const UNWRAP = {
	"a [!tip]{so‸me text} b": "a so‸me text b",
	"a [!tip|red]{x‸} b": "a x‸ b",
	"a [!ti‸p] b": "a ‸tip b",
	"a ‸[!tip]{x} b": "a ‸x b",
	"## [!tip] My ti‸tle": "## My ti‸tle",
	"## [!tip]‸": "## tip‸",
	"## [!tip] Title ##‸": "## Title ##‸",
	"> [!note] Title\n> body‸": "Title\nbody‸",
	// The innermost goes first.
	"> [!note]\n> a [!tip]{‸x} b": "> [!note]\n> a ‸x b",
	"## [!tip] My [!note]{wo‸rd}": "## [!tip] My wo‸rd",
	"> [!note] A\n> > [!tip] B\n> > b‸": "> [!note] A\n> B\n> b‸",
};

/** With a form switched off, by an older version or by sync, the commands leave it out too. */
const SWITCHED_OFF: { setting: FormSwitch; wrap: Record<string, string>; insert: Record<string, string> }[] = [
	{
		setting: ["headingCallouts", "enabled"],
		wrap: { "## My ‸title": "> [!‸\n> ## My title" },
		insert: { "## ‸My title": "## My title\n\n> [!‸" },
	},
	{
		setting: ["inlineCallouts", "enabled"],
		wrap: { "Some ‸text‸ here": "> [!‸\n> Some text here" },
		insert: { "Some te‸xt": "Some text\n\n> [!‸" },
	},
	{
		setting: ["inlineCallouts", "allowContent"],
		wrap: { "Some ‸text‸ here": "> [!‸\n> Some text here" },
		insert: { "Some te‸xt": "Some te[!‸]xt" },
	},
];

/** Nothing changes, and a message says why. */
const REFUSED: Record<string, [command: string, message: string]> = {
	"## [!tip] My ‸title": ["callout-wrap", "notice.headingAlreadyCallout"],
	"## [!ti‸p] My title": ["insert-empty-callout", "notice.headingAlreadyCallout"],
	"just ‸text": ["callout-unwrap", "notice.cursorNotInsideCallout"],
	"a `[!tip]{x}` ‸b": ["callout-unwrap", "notice.cursorNotInsideCallout"],
	"a [!tip]{x [!note]{‸y}} b": ["callout-unwrap", "notice.unwrapLeftAsIs"],
};

/** Run the command on each text of a table. */
const running = (command: string) => async (row: string) => {
	await writeAt(row);
	await browser.executeObsidianCommand(`callout-studio:${command}`);
	return readWriting;
};

const EDITING = ["insertEmptyCallout", "calloutWrap", "calloutUnwrap"].map((name) => text(`cmd.${name}`));

story("The commands that write a callout", () => {
	it("wraps a heading, and part of a line", async () => {
		await closeWelcome();
		await eventuallyEach(WRAP, running("callout-wrap"));
	});
	it("wraps whole lines in a block callout", () => eventuallyEach(WRAP_BLOCK, running("callout-wrap")));
	it("inserts the callout that fits the place", () => eventuallyEach(INSERT, running("insert-empty-callout")));
	it("unwraps, and keeps the text", () => eventuallyEach(UNWRAP, running("callout-unwrap")));

	it("says why when there is nothing to do", async () => {
		for (const [row, [command, message]] of Object.entries(REFUSED)) {
			await writeAt(row);
			await browser.executeObsidianCommand(`callout-studio:${command}`);
			await noticeSays(text(message));
			assert.equal(await readWriting(), row);
		}
	});

	it("finishes from the keyboard, and one Undo takes it back", async () => {
		await writeAt("Some ‸text‸ here");
		await runFromPalette(text("cmd.calloutWrap"));
		await eventually(readWriting, "Some [!‸]{text} here");
		await $(".suggestion-item.is-selected").waitForDisplayed();
		await browser.keys(Key.Escape);
		await undo();
		await eventually(readSource, "Some text here");
	});

	it("leaves out a form that is switched off", async () => {
		for (const { setting, wrap, insert } of SWITCHED_OFF) {
			await switchForm(setting, false);
			await eventuallyEach(wrap, running("callout-wrap"));
			await eventuallyEach(insert, running("insert-empty-callout"));
			await switchForm(setting, true);
		}
	});

	it("wraps a word in a table, which Obsidian edits in a small editor for each cell", async () => {
		await openNote(
			"Table.md",
			"Top\n\n| head | tail |\n| ---- | ---- |\n| one word here | two |\n",
			"live preview",
		);
		const cell = async (): Promise<string> => (await readWriting()).split("|").at(-3)!.trim();
		await inNote("td*=word").doubleClick();
		await eventually(cell, "one ‸word‸ here");
		await browser.executeObsidianCommand("callout-studio:callout-wrap");
		await eventually(cell, "one [!‸]{word} here");
		await browser.keys([..."warn"]);
		await $(".suggestion-item.is-selected").waitForDisplayed();
		await browser.keys(Key.Enter);
		await eventually(cell, "one [!warning]{word}‸ here");
		await browser.executeObsidianCommand("callout-studio:callout-unwrap");
		await eventually(cell, "one word‸ here");
		await browser.executeObsidianCommand("callout-studio:insert-empty-callout");
		await eventually(cell, "one word[!‸] here");
	});

	it("is offered while a note is edited, and not while it is read", async () => {
		await writeAt("text‸");
		const offered = async (): Promise<string[]> => {
			const commands = await readPalette("Callout Studio");
			return EDITING.filter((name) => commands.includes(name));
		};
		assert.deepEqual(await offered(), EDITING);
		await showNote("Welcome.md", "reading");
		assert.deepEqual(await offered(), []);
	});
});
