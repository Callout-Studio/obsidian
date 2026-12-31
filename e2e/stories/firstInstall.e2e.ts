/**
 * e2e/stories/firstInstall.e2e.ts — a vault that never had the plugin: it greets once,
 * and writes no settings file before there is something to save.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { addCallouts, ownCallout } from "../support/callouts";
import { pressEditCallout, saveCallout } from "../support/calloutEditor";
import { readDrawn, readDrawnIcons } from "../support/drawing";
import { DATA_FILE, readConfigFile } from "../support/files";
import { closeWelcome } from "../support/firstLaunch";
import { confirmIcon, openIconPicker, pressIcon, uploadPicture } from "../support/iconPicker";
import { openNote, readCallouts } from "../support/notes";
import { openPage, openSettings } from "../support/settingsScreen";
import { eventually, readTexts, story, text } from "../support/story";

const WELCOME = ".modal.cs-welcome-modal";
const PICTURE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M2 2h20v20H2z"/></svg>`;
const THREE_TIPS = "> [!tip] Title\n> text\n\n## [!tip] Heading\n\n[!tip]{pill}";

story("The first time in a vault", () => {
	it("greets with a note that shows all three forms", async () => {
		await $(WELCOME).waitForDisplayed();
		await eventually(() => readTexts(`${WELCOME} h1`), [text("welcome.title")]);
		const drawn = async (): Promise<string[]> =>
			(await readDrawn(`${WELCOME} :is(.callout, .cs-heading-callout, .cs-inline-callout)`)).map(
				(form) => form.slice(1).split(" ")[0]!,
			);
		await eventually(async () => [...new Set(await drawn())].sort(), ["block", "heading", "inline"]);
	});

	it("writes no settings file, and greets once", async () => {
		await closeWelcome();
		await openNote("First.md", "> [!recipe] Soup", "reading");
		assert.equal(await readConfigFile(DATA_FILE), null);
		await browser.reloadObsidian();
		await openNote("First.md", "> [!recipe] Soup", "reading");
		await eventually(async () => (await readCallouts("recipe")).length, 1);
		assert.equal(await $(WELCOME).isExisting(), false);
		assert.equal(await readConfigFile(DATA_FILE), null);
	});

	it("writes the file with the first change, and draws the picture that it is", async () => {
		await openNote("Tips.md", THREE_TIPS, "reading");
		await openSettings();
		await openPage(text("settings.builtInCallouts"));
		await pressEditCallout("Tip");
		await openIconPicker();
		await uploadPicture("box.svg", PICTURE);
		await pressIcon("box.svg");
		await confirmIcon();
		await saveCallout();
		await eventually(async () => (await readConfigFile(DATA_FILE))?.includes('"box.svg"'), true);
		await eventually(readDrawnIcons, ["a drawing", "a drawing", "a drawing"]);
	});

	it("has the first callout after a restart", async () => {
		await addCallouts(ownCallout("recipe", "Recipe"));
		await eventually(async () => (await readConfigFile(DATA_FILE))?.includes('"recipe"'), true);
		await browser.reloadObsidian();
		await openNote("First.md", "> [!recipe] Soup\n", "reading");
		await eventually(async () => ["#336699", "#88bbee"].includes((await readCallouts("recipe"))[0]!.accent), true);
		assert.equal(await $(WELCOME).isExisting(), false);
	});
});
