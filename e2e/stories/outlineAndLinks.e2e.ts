/**
 * e2e/stories/outlineAndLinks.e2e.ts — heading callouts in Obsidian's own Outline
 * pane, and in the list that opens after `[[Note#`. Obsidian has no public way into
 * either, so a new version can break both without a word.
 */
import { $, $$, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { Key } from "webdriverio";
import { addCallouts, changeCallout, ownCallout } from "../support/callouts";
import { readDrawn } from "../support/drawing";
import { closeWelcome } from "../support/firstLaunch";
import { focusNote, openNote, readSource, readWriting, writeAt } from "../support/notes";
import { switchForm } from "../support/pluginSettings";
import { eventually, isPhone, press, story } from "../support/story";

const MARKDOWN = [
	"## [!quiet] Plan",
	"## [!quiet]",
	"## [!mystery]",
	"## Plain",
	"### [!quiet|pink] Deep",
	"## !quiet word",
].join("\n\n");
/** What Obsidian itself shows for each heading. */
const RAW = ["!quiet Plan", "!quiet", "!mystery", "Plain", "!quiet|pink Deep", "!quiet word"];

const titles = (name: string, icon = ""): string[] => [
	`<link quiet${icon}>Plan`,
	`<link quiet${icon}>${name}`,
	"<link mystery?>mystery",
	"Plain",
	`<link quiet${icon}>Deep`,
	"!quiet word",
];

/** Show the Outline, and check what is in it. On a phone it is in a drawer over the note. */
async function outlineShows(...headings: string[]): Promise<void> {
	await browser.executeObsidianCommand("outline:open");
	await eventually(() => readDrawn(`[data-type="outline"] .tree-item-inner`), headings);
	await browser.executeObsidian(({ app, obsidian }) => {
		if (obsidian.Platform.isPhone) app.workspace.rightSplit.collapse();
	});
	await $(".workspace-drawer.mod-right").waitForDisplayed({ reverse: true });
}
const readSuggestions = (): Promise<string[]> => readDrawn(".suggestion-item .suggestion-title");

/** An empty note, and `words` typed in it. */
async function typeInNewNote(path: string, words: string): Promise<void> {
	await openNote(path, "", "live preview");
	await focusNote();
	await browser.keys([...words]);
}

story("Heading callouts in the Outline and in links", () => {
	it("shows them in the Outline without the token", async () => {
		await closeWelcome();
		await addCallouts(ownCallout("quiet", "Library Voice"));
		await openNote("Plan.md", MARKDOWN, "live preview");
		await outlineShows(...titles("Library Voice"));
	});

	it("follows a callout that changes, and the note", async () => {
		await changeCallout("quiet", { displayName: "Hush", hideIcon: true });
		await outlineShows(...titles("Hush", " (no icon)"));
		await changeCallout("quiet", { displayName: "Library Voice", hideIcon: false });
		await openNote("Plan.md", `${MARKDOWN}\n\n## [!quiet] New\n`, "live preview");
		await outlineShows(...titles("Library Voice"), "<link quiet>New");
	});

	it("gives the Outline back when the plugin does not draw headings", async () => {
		await switchForm(["headingCallouts", "enabled"], false);
		await outlineShows(...RAW, "!quiet New");
		await switchForm(["headingCallouts", "enabled"], true);
		await outlineShows(...titles("Library Voice"), "<link quiet>New");
	});

	it("shows them in the list of a link's headings", async () => {
		await openNote("Plan.md", MARKDOWN, "live preview");
		await typeInNewNote("From.md", "[[Plan#");
		await eventually(readSuggestions, titles("Library Voice"));
	});

	it("writes the name into a link to a heading without a title", async () => {
		await browser.keys(Key.ArrowDown);
		await browser.keys(Key.Enter);
		await eventually(readSource, "[[Plan#[!quiet]|Library Voice]]");
	});

	it("leaves a heading with a title to Obsidian", async () => {
		await typeInNewNote("Titled.md", "[[Plan#");
		await eventually(readSuggestions, titles("Library Voice"));
		await browser.keys(Key.Enter);
		await eventually(readSource, "[[Plan#[!quiet] Plan]]");
	});

	it("selects the name after Tab, ready to be typed over", async () => {
		await typeInNewNote("Tab.md", "[[Plan#");
		await eventually(readSuggestions, titles("Library Voice"));
		await browser.keys(Key.ArrowDown);
		await browser.keys(Key.Tab);
		await eventually(readSource, "[[Plan#[!quiet]|Library Voice]]");
		await browser.keys([..."Rules"]);
		await eventually(readSource, "[[Plan#[!quiet]|Rules]]");
	});

	it("goes to the heading from the icon of a link, and shows the link's source from its name", async () => {
		const showLinks = (): Promise<void> => writeAt("Go ‸to\n\n[[Plan#[!quiet]]] and [[Plan#[!quiet]|rules]]");
		const place = (): Promise<string> =>
			browser.executeObsidian(({ app }) => {
				const line = app.workspace.activeEditor?.editor?.getCursor().line;
				return `${app.workspace.getActiveFile()?.path}, line ${line}`;
			});
		for (const link of [0, 1]) {
			await showLinks();
			await eventually(async () => $$(".cs-ref-token-link").length, 2);
			await press($$(".cs-ref-token-link")[link]!);
			await eventually(place, "Plan.md, line 2");
		}
		await showLinks();
		await press($(".cs-ref-link"));
		await eventually(readWriting, "Go to\n\n[[Plan#[!‸quiet]]] and [[Plan#[!quiet]|rules]]");
		assert.equal(await $(".cs-ref-link").isExisting(), false);
	});

	it("opens a link in a new tab with Ctrl", async () => {
		if (await isPhone()) return;
		const tabs = (): Promise<number> =>
			browser.executeObsidian(({ app }) => app.workspace.getLeavesOfType("markdown").length);
		await writeAt("Go ‸to\n\n[[Plan#[!quiet]]]");
		const before = await tabs();
		await $(".cs-ref-link").waitForDisplayed();
		await browser.action("key").down(Key.Ctrl).perform(true);
		await press($(".cs-ref-link"));
		await browser.action("key").up(Key.Ctrl).perform();
		await eventually(tabs, before + 1);
	});
});
