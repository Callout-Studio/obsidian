/**
 * e2e/stories/scanForCallouts.e2e.ts — Scan for callouts: the types that notes use and
 * the plugin does not know become rows, once.
 */
import { $, browser } from "@wdio/globals";
import { obsidianPage } from "wdio-obsidian-service";
import { readSavedCallouts } from "../support/dataFile";
import { closeWelcome } from "../support/firstLaunch";
import { inMainWindow, openPage, openSettings, readList } from "../support/settingsScreen";
import { eventually, press, story, text } from "../support/story";

const SCAN = text("settings.rescanVaultHintAction");

const NOTES = {
	"Zoo.md": "> [!zebra]\n> Stripes.\n\n# [!Lion] The king\n\nA [!parrot] speaks.\n\n> [!note]\n> Known.\n",
	"More/Again.md": "> [!ZEBRA] The same one\n> Stripes.\n",
	"Code.md": "```\n> [!tiger]\n```\n\nAnd `[!snake]` too.\n",
};
const FOUND = ["Lion", "Parrot", "Zebra"];

const readRows = async (): Promise<string[]> => (await readList()).shown;
const readSaved = (): Promise<string[]> =>
	inMainWindow(async () => (await readSavedCallouts()).map((callout) => callout.displayName).sort());

async function openMyCallouts(): Promise<void> {
	await openSettings();
	await openPage(text("settings.myCalloutTypes"));
}

/** Press Scan, and wait until it says how many callouts it added. */
async function scan(added: number): Promise<void> {
	await press($(`.setting-item-name=${SCAN}`));
	await $(`.setting-item-name=${text("manualDiscovery.scanning")}`).waitForExist();
	await $(`.notice*=${text("settings.rescanComplete", { count: String(added) })}`).waitForDisplayed();
	await $(`.setting-item-name=${SCAN}`).waitForExist();
}

story("Scan for callouts", () => {
	it("adds nothing by itself", async () => {
		await closeWelcome();
		for (const [path, markdown] of Object.entries(NOTES)) await obsidianPage.write(path, markdown);
		await openMyCallouts();
		await eventually(readRows, []);
	});

	it("adds what the notes use, and nothing that is only in code", async () => {
		await scan(FOUND.length);
		await eventually(readRows, FOUND);
		await eventually(readSaved, FOUND);
	});

	it("adds nothing twice, also after Obsidian starts again", async () => {
		await browser.switchToWindow(await obsidianPage.getMainWindowHandle());
		await browser.reloadObsidian();
		await openMyCallouts();
		await eventually(readRows, FOUND);
		await scan(0);
		await eventually(readRows, FOUND);
	});
});
