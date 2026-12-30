/**
 * e2e/stories/firstInstall.e2e.ts — a vault that never had the plugin: it greets once,
 * and writes no settings file before there is something to save.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { addCallouts, ownCallout } from "../support/callouts";
import { readDrawn } from "../support/drawing";
import { DATA_FILE, readConfigFile } from "../support/files";
import { closeWelcome } from "../support/firstLaunch";
import { openNote, readCallouts } from "../support/notes";
import { eventually, readTexts, story, text } from "../support/story";

const WELCOME = ".modal.cs-welcome-modal";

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

	it("writes the file with the first callout, and has it after a restart", async () => {
		await addCallouts(ownCallout("recipe", "Recipe"));
		await eventually(async () => (await readConfigFile(DATA_FILE))?.includes('"recipe"'), true);
		await browser.reloadObsidian();
		await openNote("First.md", "> [!recipe] Soup\n", "reading");
		await eventually(async () => ["#336699", "#88bbee"].includes((await readCallouts("recipe"))[0]!.accent), true);
		assert.equal(await $(WELCOME).isExisting(), false);
	});
});
