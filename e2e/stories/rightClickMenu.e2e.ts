/**
 * e2e/stories/rightClickMenu.e2e.ts — the plugin's part of Obsidian's right-click
 * menu: what it offers on each callout, what each action does to the note, and the
 * settings page that chooses them.
 *
 * On a computer only: a phone has no right-click, and its long press selects text.
 */
import { browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { Key } from "webdriverio";
import type { ChainablePromiseElement } from "webdriverio";
import { addCallouts, ownCallout } from "../support/callouts";
import { cancelCallout, readName, saveCallout } from "../support/calloutEditor";
import { closeWelcome } from "../support/firstLaunch";
import { closeMenu, pressMenuItem, readMenu, rightClick } from "../support/menu";
import { noticeSays } from "../support/notices";
import { inNote, openNote, readSource, showNote, undo } from "../support/notes";
import {
	box,
	closeSettings,
	MAIN_PAGE,
	openPage,
	openSettings,
	pressInBox,
	readBox,
	readPageTitle,
	rowCalled,
	pressBoxReset,
} from "../support/settingsScreen";
import { eventually, eventuallyEach, press, story, text } from "../support/story";

const NOTE = "Plan.md";
const BLOCK = "> [!quiet]+ Block\n> text\n>> [!note] Inner\n>> deep\n>\n> after";
const SECTION = "## [!quiet] Plan\n\nbody\n\n### Sub\n\nmore\n";
const REST = "## End\n\nsee [!quiet] and [!mystery] and [!quiet]{a [link](https://example.com)} done\n";
const MARKDOWN = `Top\n\n${BLOCK}\n\n${SECTION}\n${REST}`;

/** Callouts of one type side by side, a quote of its own, and `[!…]` that is only code. */
const NESTED = [
	"Top",
	"",
	"> [!quiet] One",
	"> first",
	">",
	"> > [!quiet] Two",
	"> > second",
	">",
	"> between",
	">",
	"> > [!quiet] Three",
	"> > third",
	"> >",
	"> > > [!note] Four",
	"> > > fourth",
	">",
	"> last",
	"",
	"> [!note] Five",
	"> ```",
	"> [!quiet] code",
	"> ```",
	">",
	"> fifth",
	"",
].join("\n");
/** A word in the note, and the callout it is in. */
const PRESSED = {
	first: "[!quiet] One",
	second: "[!quiet] Two",
	between: "[!quiet] One",
	third: "[!quiet] Three",
	fourth: "[!note] Four",
	last: "[!quiet] One",
	fifth: "[!note] Five",
};

const action = (name: string): string => text(`contextMenu.${name}`);
const EDIT = action("editCallout");
const CREATE = action("createCallout");
const COPY = action("copyMarkdown");
const SETTINGS = action("openSettings");
const CLOSED = action("setFoldClosed");
const OPEN = action("setFoldOpen");
const NOT_FOLDED = action("setFoldNone");
const CUT = action("cutSection");
const COPY_SECTION = action("copySection");
const DELETE = action("deleteSection");
const OURS = [EDIT, CREATE, COPY, SETTINGS, CLOSED, OPEN, NOT_FOLDED, CUT, COPY_SECTION, DELETE];

/** The page that chooses the actions, and its box for inline callouts. */
const [MENU, HIDDEN] = [text("menuCustomize.inline"), text("menuCustomize.hiddenInline")];
const SETTINGS_ROW = text("menuItem.openSettings");
const CREATE_OR_EDIT = text("menuItem.createOrEdit");

const block = (id: string): ChainablePromiseElement => inNote(`.callout[data-callout="${id}"] > .callout-title`);
const heading = (): ChainablePromiseElement => inNote(".cs-heading-title");
const inline = (id: string): ChainablePromiseElement =>
	inNote(`.cs-inline-callout:not(.cs-inline-has-content)[data-callout="${id}"]`);

/** The plugin's own actions in the menu of `target`. Obsidian's stand around them. */
async function offers(target: ChainablePromiseElement, actions: string[]): Promise<void> {
	await rightClick(target);
	await eventually(async () => (await readMenu()).filter((item) => OURS.includes(item)), actions);
	await closeMenu();
}

async function choose(target: ChainablePromiseElement, item: string): Promise<void> {
	await rightClick(target);
	await pressMenuItem(item);
}

async function copied(): Promise<string> {
	return browser.executeObsidian(() => navigator.clipboard.readText());
}

/** Check the note, take the last change back, and check that nothing of it is left. */
async function changedTo(markdown: string): Promise<void> {
	await eventually(readSource, markdown);
	await undo();
	await eventually(readSource, MARKDOWN);
}

story(
	"The right-click menu of a callout",
	() => {
		it("offers what fits each callout", async () => {
			await closeWelcome();
			await addCallouts(ownCallout("quiet", "Library Voice"));
			await openNote(NOTE, MARKDOWN, "live preview");
			await offers(block("quiet"), [COPY, CLOSED, NOT_FOLDED, EDIT, SETTINGS]);
			await offers(block("note"), [COPY, CLOSED, OPEN, EDIT, SETTINGS]);
			await offers(heading(), [CUT, COPY_SECTION, DELETE, EDIT, SETTINGS]);
			await offers(inline("quiet"), [EDIT, SETTINGS]);
			await offers(inline("mystery"), [CREATE, SETTINGS]);
			// The press opened a menu, and did not select the word under it.
			assert.equal(
				await browser.executeObsidian(({ app }) => app.workspace.activeEditor!.editor!.getSelection()),
				"",
			);
		});

		it("offers nothing on a link in a callout, or on plain text", async () => {
			await offers(inNote(".cs-inline-callout a"), []);
			await offers(inNote(".cm-line=Top"), []);
		});

		it("changes how a block callout folds", async () => {
			await choose(block("quiet"), CLOSED);
			await changedTo(MARKDOWN.replace("]+ Block", "]- Block"));
			await choose(block("quiet"), NOT_FOLDED);
			await changedTo(MARKDOWN.replace("]+ Block", "] Block"));
			await choose(block("note"), OPEN);
			await changedTo(MARKDOWN.replace("[!note]", "[!note]+"));
		});

		it("copies a callout: the whole of it, or the inner one alone", async () => {
			await choose(block("quiet"), COPY);
			await eventually(copied, BLOCK);
			await choose(block("note"), COPY);
			await eventually(copied, ">> [!note] Inner\n>> deep");
		});

		for (const view of ["live preview", "reading", "source"] as const) {
			it(`finds the callout that was pressed among nested ones: ${view}`, async () => {
				await openNote(`Nested ${view}.md`, NESTED, view);
				await eventuallyEach(PRESSED, async (word) => {
					const line = view === "source" ? inNote(`.cm-line*=${word}`) : inNote(`p*=${word}`);
					await choose(line, COPY);
					return async () => (await copied()).split("\n")[0]!.replace(/^[> ]*/, "");
				});
				await openNote(NOTE, MARKDOWN, "live preview");
			});
		}

		it("copies, cuts and deletes the section of a heading callout, up to the next heading like it", async () => {
			await choose(heading(), COPY_SECTION);
			await eventually(copied, SECTION);
			await browser.executeObsidian(() => navigator.clipboard.writeText(""));
			await choose(heading(), CUT);
			await eventually(copied, SECTION);
			await changedTo(MARKDOWN.replace(`${SECTION}\n`, ""));
			await choose(heading(), DELETE);
			await changedTo(MARKDOWN.replace(`${SECTION}\n`, ""));
		});

		it("keeps a section that could not be copied", async () => {
			await browser.executeObsidian(() => {
				const clipboard = navigator.clipboard as unknown as { writeText?: unknown };
				clipboard.writeText = () => Promise.reject(new Error("refused"));
			});
			await choose(heading(), CUT);
			await noticeSays(text("notice.clipboardWriteFailed"));
			assert.equal(await readSource(), MARKDOWN);
			await browser.executeObsidian(() => {
				delete (navigator.clipboard as unknown as { writeText?: unknown }).writeText;
			});
		});

		it("offers no changes to the note in Reading view", async () => {
			await showNote(NOTE, "reading");
			await offers(block("quiet"), [COPY, EDIT, SETTINGS]);
			await offers(heading(), [COPY_SECTION, EDIT, SETTINGS]);
			await offers(inline("mystery"), [CREATE, SETTINGS]);
			await choose(block("note"), COPY);
			await eventually(copied, ">> [!note] Inner\n>> deep");
		});

		it("works on the text in Source mode", async () => {
			await showNote(NOTE, "source");
			await offers(inNote(".cm-line*=after"), [COPY, CLOSED, NOT_FOLDED, EDIT, SETTINGS]);
			await offers(inNote(".cm-line*=deep"), [COPY, CLOSED, OPEN, EDIT, SETTINGS]);
			await showNote(NOTE, "live preview");
		});

		it("opens the editor of the callout, or a new one with the ID filled in", async () => {
			await choose(inline("quiet"), EDIT);
			await eventually(readName, "Library Voice");
			await cancelCallout();
			await choose(inline("mystery"), CREATE);
			await eventually(readName, "Mystery");
			await saveCallout();
			await offers(inline("mystery"), [EDIT, SETTINGS]);
		});

		it("opens the plugin's settings", async () => {
			await choose(heading(), SETTINGS);
			await openSettings();
			await eventually(readPageTitle, MAIN_PAGE);
		});

		it("follows the page that chooses and orders the actions", async () => {
			await openPage(text("menuCustomize.title"));
			await eventually(() => readBox(MENU), [CREATE_OR_EDIT, SETTINGS_ROW]);
			await press(box(MENU).$(rowCalled(CREATE_OR_EDIT)));
			await browser.keys([Key.Alt, Key.ArrowDown]);
			await eventually(() => readBox(MENU), [SETTINGS_ROW, CREATE_OR_EDIT]);
			await closeSettings();
			await offers(inline("quiet"), [SETTINGS, EDIT]);
		});

		it("hides an action, and brings it back", async () => {
			await openSettings();
			await openPage(text("menuCustomize.title"));
			await pressInBox(MENU, SETTINGS_ROW, "Delete");
			await eventually(() => readBox(MENU), [CREATE_OR_EDIT]);
			await eventually(() => readBox(HIDDEN), [SETTINGS_ROW]);
			await closeSettings();
			await offers(inline("quiet"), [EDIT]);
			await offers(heading(), [CUT, COPY_SECTION, DELETE, EDIT, SETTINGS]);

			await openSettings();
			await openPage(text("menuCustomize.title"));
			await press(box(HIDDEN).$(rowCalled(SETTINGS_ROW)));
			await eventually(() => readBox(MENU), [CREATE_OR_EDIT, SETTINGS_ROW]);
			await eventually(() => readBox(HIDDEN), []);

			await pressInBox(MENU, CREATE_OR_EDIT, "Delete");
			await eventually(() => readBox(MENU), [SETTINGS_ROW]);
			await pressBoxReset(MENU);
			await eventually(() => readBox(MENU), [CREATE_OR_EDIT, SETTINGS_ROW]);
			await eventually(() => readBox(HIDDEN), []);
		});
	},
	{ only: "computer" },
);
