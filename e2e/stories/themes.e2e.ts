/**
 * e2e/stories/themes.e2e.ts — a theme with callouts of its own: which ones it keeps,
 * what the plugin offers for them, and that all of it follows the theme, live, without
 * a word of it in the settings file.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { addCallouts, changeCallout, ownCallout } from "../support/callouts";
import { cancelCallout, pressAddCallout, pressEditCallout, typeName } from "../support/calloutEditor";
import { fillCommand, pressAddCommand, saveCommand } from "../support/commandEditor";
import { readDrawing, readDrawn } from "../support/drawing";
import { DATA_FILE, readConfigFile } from "../support/files";
import { closeWelcome } from "../support/firstLaunch";
import { closeMenu, readMenu } from "../support/menu";
import { openNote, readCallouts, showNote, writeAt } from "../support/notes";
import { isInPalette } from "../support/palette";
import {
	closeSettings,
	inMainWindow,
	leavePage,
	openPage,
	openRowMenu,
	openSettings,
	pageNames,
	pressSwitch,
	readBox,
} from "../support/settingsScreen";
import { eventually, press, readTexts, settled, story, text } from "../support/story";
import { chooseTheme, drawIn, installTheme, setSnippet, writeTheme } from "../support/themes";

const THEME = "Sea";
const RED = "#c80000";
const SEA = "#0064c8";
const OWN = "#336699";

/** A theme that draws Tip, a name of Recipe's and a callout of its own, and names Bug without drawing it any different. */
const CSS = `
.callout[data-callout="tip"] .callout-title { color: rgb(200, 0, 0); }
.callout[data-callout="wave"] { --callout-icon: lucide-waves; }
.callout[data-callout="wave"] .callout-title { color: rgb(0, 100, 200); }
.callout[data-callout="foam"] .callout-title { color: rgb(0, 100, 200); }
.callout[data-callout="bug"] { opacity: 1; }
.callout[data-callout-metadata~="wide"] { max-width: none; }
`;

/** What a theme gives the whole app, and Obsidian's callouts are built from. */
const ANOTHER_SHAPE = "body { --radius-s: 0px; --radius-m: 0px; --size-4-3: 30px; --size-4-4: 30px; --icon-m: 40px; }";

const COMMAND = "Insert Tip inline callout";

const NOTE = "Sea.md";
const MARKDOWN = [
	"Callouts",
	"> [!tip] Tip",
	"> [!wave] Wave",
	"> [!bug] Bug",
	"> [!recipe] Recipe",
	"## [!tip] In a heading",
	"In a line: [!tip]{here} and [!recipe]{there}.",
].join("\n\n");

/** The colour of the note's first callout of each of these types. */
const readColors = async (...ids: string[]): Promise<string[]> =>
	Promise.all(ids.map(async (id) => (await readCallouts(id))[0]?.accent ?? "none"));

/** What the plugin draws in the note besides block callouts. */
const readTokens = async (): Promise<string[]> => (await readDrawing()).filter((line) => !line.startsWith("<block"));

/** Whether the palette has the user's command, in a note that is being edited. */
async function commandIsOffered(): Promise<boolean> {
	await writeAt("‸");
	return isInPalette(COMMAND);
}

/** The shape of the first callout in the open note. Its icon can be another size, so its text is under something, and not at a place. */
const readShape = (): Promise<string[]> =>
	browser.execute(() => {
		const part = (name: string): Element => document.querySelector(`.markdown-reading-view ${name}`)!;
		const start = (name: string): number => {
			const words = document.createRange();
			words.selectNodeContents(part(name));
			return words.getBoundingClientRect().left;
		};
		const { borderRadius, padding } = getComputedStyle(part(".callout"));
		const isUnderTitle = Math.abs(start(".callout-content p") - start(".callout-title-inner")) < 1;
		return [`corners ${borderRadius}`, `padding ${padding}`, `text under the ${isUnderTitle ? "title" : "icon"}`];
	});

const readSaved = (): Promise<string | null> => readConfigFile(DATA_FILE);
const readRows = (): Promise<string[]> => readTexts(".setting-page .cs-row-name");
const themePage = text("settings.themeCalloutsHeading");

let saved: string | null;
let bug: string;

story("A theme that styles callouts", () => {
	it("starts with every callout as the plugin draws it", async () => {
		await closeWelcome();
		await drawIn("light");
		await addCallouts(ownCallout("recipe", "Recipe", ["foam"]));
		await openSettings();
		await openPage(text("commandBuilder.title"));
		await pressAddCommand();
		await fillCommand({ callout: "Tip", format: "Inline", action: "Insert" });
		await saveCommand();
		await closeSettings();
		await eventually(commandIsOffered, true);
		await changeCallout("tip", { colorLight: "#00aa00", colorDark: "#00aa00" });
		await openNote(NOTE, MARKDOWN, "reading");
		await eventually(() => readColors("tip", "recipe"), ["#00aa00", OWN]);
		await eventually(async () => (await readTokens()).length, 3);
		bug = (await readColors("bug"))[0]!;
		await eventually(async () => (await readSaved())?.includes("#00aa00"), true);
		saved = await readSaved();
	});

	it("leaves the theme's callouts to the theme, as block callouts only", async () => {
		await installTheme(THEME, CSS);
		await chooseTheme(THEME);
		await eventually(() => readColors("tip", "wave", "bug", "recipe"), [RED, SEA, bug, OWN]);
		await eventually(readTokens, [
			"Callouts",
			"[!tip] In a heading",
			"In a line: [!tip]{here} and <inline recipe: there>.",
		]);
		await showNote(NOTE, "live preview");
		await eventually(() => readColors("tip", "wave", "bug", "recipe"), [RED, SEA, bug, OWN]);
	});

	it("lists them on a page of their own, to look at and not to change", async () => {
		await openSettings();
		await eventually(async () => (await pageNames()).includes(themePage), true);
		await openPage(themePage);
		await eventually(readRows, ["Tip", "Wave"]);
		await openRowMenu("Tip");
		await eventually(readMenu, [
			`${text("usage.menu")} 3`,
			text("settings.replaceAction"),
			text("settings.convertUsesAction"),
		]);
		await closeMenu();
		await press($(`aria/${text("settings.themePreviewAria", { name: "Wave" })}`));
		const window = `.modal*=${text("themePreview.title", { name: "Wave" })}`;
		await $(window).waitForDisplayed();
		await eventually(() => readColors("wave"), [SEA]);
		await press($(`button=${text("editor.themePreviewClose")}`));
		await $(window).waitForExist({ reverse: true });
	});

	it("leaves the ones it draws no different where they are", async () => {
		await leavePage();
		await openPage(text("settings.builtInCallouts"));
		const rows = await settled(readRows);
		assert.ok(rows.includes("Bug") && !rows.includes("Tip"), rows.join());
	});

	it("refuses a new callout with the ID of one of them", async () => {
		await leavePage();
		await openPage(text("settings.myCalloutTypes"));
		await pressAddCallout();
		await typeName("Wave");
		await eventually(
			async () => (await readTexts(".modal")).join().includes(text("editor.idFromTheme", { theme: THEME })),
			true,
		);
		await cancelCallout();
	});

	it("says so when the theme draws one of a callout's names", async () => {
		await pressEditCallout("Recipe");
		const says = text("editor.namesFromTheme", { theme: THEME, names: "[!foam]" });
		await eventually(async () => (await readTexts(".modal")).join().includes(says), true);
		await cancelCallout();
	});

	it("pauses a command that writes what the theme cannot draw", async () => {
		await leavePage();
		await openPage(text("commandBuilder.title"));
		await eventually(
			async () => (await readBox(text("commandBuilder.yourCommands"))).join().includes(COMMAND),
			true,
		);
		assert.ok((await readTexts(".setting-page")).join().includes(text("commandBuilder.pausedTag")));
	});

	it("offers its callouts and its words while you type, and not where it cannot draw them", async () => {
		await closeSettings();
		await eventually(commandIsOffered, false);
		await browser.keys([..."> [!wav"]);
		await eventually(
			async () => (await settled(() => readDrawn(".suggestion-item"))).some((row) => /^Wave/.test(row)),
			true,
		);
		await writeAt("‸");
		await browser.keys([..."see [!wav"]);
		await eventually(async () => (await readDrawn(".suggestion-item")).some((row) => /^Wave/.test(row)), false);
		await writeAt("‸");
		await browser.keys([..."> [!recipe|wid"]);
		await eventually(async () => (await readDrawn(".suggestion-item"))[0]?.startsWith("wide"), true);
		// The groups are told apart, and the row that is lit says how it goes with the rest.
		const readNote = (): Promise<string> => readTexts(".cs-meta-suggestion-footer").then((lines) => lines.join());
		await writeAt("‸");
		await browser.keys([..."> [!recipe|"]);
		await eventually(
			() => readTexts(".cs-meta-suggestion-heading"),
			[text("metadataSuggest.colors"), text("metadataSuggest.layout"), THEME],
		);
		await browser.keys([..."pink wid"]);
		await eventually(readNote, `${THEME} · ${text("metadataSuggest.needsSpace")}`);
		await writeAt("> [!recipe|pink ‸]");
		await browser.keys([..."purpl"]);
		await eventually(readNote, text("metadataSuggest.replaces", { word: "pink" }));
	});

	it("does not offer them once that is switched off, and does not call their names free either", async () => {
		const readOffers = async (words: string): Promise<string[]> => {
			await writeAt("‸");
			await browser.keys([...words]);
			return settled(() => readDrawn(".suggestion-item"));
		};
		const pressBoth = async (): Promise<void> => {
			await openSettings();
			await openPage(text("settings.autocompleteAndMetadata"));
			await pressSwitch(text("settings.suggestThemeCallouts"));
			await pressSwitch(text("settings.suggestThemeMetadata"));
			await closeSettings();
		};
		await pressBoth();
		assert.deepEqual(await readOffers("> [!wav"), [text("autocomplete.createNew", { name: "wav" })]);
		assert.equal((await readOffers("> [!recipe|wid"))[0]?.startsWith("wide"), false);
		await writeAt("‸");
		await browser.keys([..."> [!wave"]);
		await eventually(() => readDrawn(".suggestion-item"), []);
		await pressBoth();
	});

	it("is drawn anew when the theme changes on the disk", async () => {
		await showNote(NOTE, "reading");
		await writeTheme(THEME, `${CSS}\n.callout[data-callout="recipe"] .callout-title { color: rgb(1, 2, 3); }`);
		await eventually(() => readColors("tip", "recipe"), [RED, "#010203"]);
		await eventually(readTokens, [
			"Callouts",
			"[!tip] In a heading",
			"In a line: [!tip]{here} and [!recipe]{there}.",
		]);
		await writeTheme(THEME, CSS);
		await eventually(() => readColors("recipe"), [OWN]);
		await eventually(async () => (await readTokens())[2], "In a line: [!tip]{here} and <inline recipe: there>.");
	});

	it("draws every callout itself once the theme's styles are switched off, and gives them back", async () => {
		await openSettings();
		await openPage(themePage);
		await pressSwitch(text("settings.themeCalloutStyles"));
		await eventually(() => inMainWindow(() => readColors("tip", "recipe")), ["#00aa00", OWN]);
		await eventually(
			() => inMainWindow(async () => (await readTokens()).join().includes("<inline tip: here>")),
			true,
		);
		await eventually(readRows, []);
		await pressSwitch(text("settings.themeCalloutStyles"));
		await eventually(() => inMainWindow(() => readColors("tip", "wave", "recipe")), [RED, SEA, OWN]);
		await eventually(readRows, ["Tip", "Wave"]);
		await closeSettings();
	});

	it("gives them Obsidian's own shape then, also where the theme changes the whole app's", async () => {
		await chooseTheme("");
		await openNote("Shape.md", "> [!bug] Title\n> Text", "reading");
		const own = await settled(readShape);
		await writeTheme(THEME, CSS + ANOTHER_SHAPE);
		await chooseTheme(THEME);
		await eventually(async () => (await readShape())[0], "corners 0px");
		await openSettings();
		await openPage(themePage);
		await pressSwitch(text("settings.themeCalloutStyles"));
		await eventually(() => inMainWindow(readShape), own);
		await pressSwitch(text("settings.themeCalloutStyles"));
		await closeSettings();
		await writeTheme(THEME, CSS);
		await showNote(NOTE, "reading");
		await eventually(() => readColors("tip"), [RED]);
	});

	it("follows light and dark, where the theme styles a callout in one of them", async () => {
		await writeTheme(
			THEME,
			CSS.replace('.callout[data-callout="tip"]', '.theme-dark .callout[data-callout="tip"]'),
		);
		await eventually(() => readColors("tip"), ["#00aa00"]);
		await drawIn("dark");
		await eventually(() => readColors("tip"), [RED]);
		await drawIn("light");
		await eventually(() => readColors("tip"), ["#00aa00"]);
		await writeTheme(THEME, CSS);
		await eventually(() => readColors("tip"), [RED]);
	});

	it("is there from the start after a restart", async () => {
		await browser.reloadObsidian();
		await showNote(NOTE, "reading");
		await eventually(() => readColors("tip", "wave", "recipe"), [RED, SEA, OWN]);
		await eventually(async () => (await readTokens())[1], "[!tip] In a heading");
	});

	it("gives everything back with another theme, and saved nothing of it", async () => {
		await chooseTheme("");
		await eventually(() => readColors("tip", "recipe"), ["#00aa00", OWN]);
		await eventually(async () => (await readTokens()).join().includes("<inline tip: here>"), true);
		await eventually(commandIsOffered, true);
		await openSettings();
		await eventually(async () => (await pageNames()).includes(themePage), false);
		await closeSettings();
		assert.deepEqual(callouts(await readSaved()), callouts(saved));
	});

	it("draws a snippet's callout as the snippet does", async () => {
		await showNote(NOTE, "reading");
		const css = '.callout[data-callout="recipe"] .callout-title { color: rgb(9, 9, 9) !important; }';
		await setSnippet("mine", css, true);
		await eventually(() => readColors("recipe"), ["#090909"]);
		await setSnippet("mine", css, false);
		await eventually(() => readColors("recipe"), [OWN]);
	});
});

/** The callouts in a settings file: what a theme must not touch. */
const callouts = (file: string | null): unknown => (JSON.parse(file!) as { callouts: unknown }).callouts;
