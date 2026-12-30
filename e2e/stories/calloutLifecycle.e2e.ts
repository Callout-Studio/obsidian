/**
 * e2e/stories/calloutLifecycle.e2e.ts — a callout from its first day to its last:
 * made in the settings, seen in a note, changed, still there after a restart,
 * deleted, and brought back with Undo.
 *
 * After each change the story looks in the three places it has to reach: the list in
 * the settings, data.json on the disk, and a note that is open all along.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { obsidianPage } from "wdio-obsidian-service";
import { pickColor, pressAddCallout, pressEditCallout, saveCallout, typeName } from "../support/calloutEditor";
import { readSavedCallouts } from "../support/dataFile";
import { closeWelcome } from "../support/firstLaunch";
import { type CalloutLook, openNote, readCallouts, showNote } from "../support/notes";
import {
	chooseFromRowMenu,
	closeSettings,
	inMainWindow,
	openPage,
	openSettings,
	readList,
} from "../support/settingsScreen";
import { eventually, press, story, text } from "../support/story";

const NOTE = "Pasta.md";
/** The first line is where the cursor starts: a callout with the cursor in it shows its source. */
const MARKDOWN = "Dinner\n\n> [!recipe]\n> Boil the water.\n\n> [!recipe] With sauce\n> Fry the garlic.\n";

/** Obsidian's own colours in its light mode, as the Color list offers them. */
const BLUE = "#086ddd";
const GREEN = "#08b94e";
const RED = "#e93147";

/** The note's two callouts: one named by its type, one by the note. */
function bothIn(accent: string): CalloutLook[] {
	return ["Recipe", "With sauce"].map((title) => ({ title, accent, icon: "lucide-pencil" }));
}

const readNote = (): Promise<CalloutLook[]> => readCallouts("recipe");
const readNoteFromSettings = (): Promise<CalloutLook[]> => inMainWindow(readNote);
const readRows = async (): Promise<string[]> => (await readList()).shown;
const readSaved = async (): Promise<string[]> =>
	(await readSavedCallouts()).map((callout) => `${callout.id} ${callout.colorLight}`);
const readSavedFromSettings = (): Promise<string[]> => inMainWindow(readSaved);

async function openMyCallouts(): Promise<void> {
	await openSettings();
	await openPage(text("settings.myCalloutTypes"));
}

story("A callout, from made to deleted", () => {
	it("looks like the default callout before it is made", async () => {
		await closeWelcome();
		await openNote(NOTE, MARKDOWN, "reading");
		await eventually(readNote, bothIn(BLUE));
	});

	it("is made in the settings, and the open note shows it", async () => {
		await openMyCallouts();
		await pressAddCallout();
		await typeName("Recipe");
		await pickColor("Green");
		await saveCallout();
		await eventually(readRows, ["Recipe"]);
		await eventually(readSavedFromSettings, [`recipe ${GREEN}`]);
		await eventually(readNoteFromSettings, bothIn(GREEN));
	});

	it("changes in the note when it is saved, and not before", async () => {
		await pressEditCallout("Recipe");
		await pickColor("Red");
		assert.deepEqual(await readNoteFromSettings(), bothIn(GREEN));
		await saveCallout();
		await eventually(readSavedFromSettings, [`recipe ${RED}`]);
		await eventually(readNoteFromSettings, bothIn(RED));
	});

	it("looks the same while the note is edited", async () => {
		await closeSettings();
		await showNote(NOTE, "live preview");
		await eventually(readNote, bothIn(RED));
	});

	it("is still there after Obsidian starts again", async () => {
		await browser.reloadObsidian();
		await showNote(NOTE, "reading");
		await eventually(readNote, bothIn(RED));
		await openMyCallouts();
		await eventually(readRows, ["Recipe"]);
	});

	it("asks before it is deleted, and leaves the note's text alone", async () => {
		await chooseFromRowMenu("Recipe", text("settings.deleteAction"));
		const question = $(`.modal*=${text("deleteModal.bodyInUse", { count: "2", files: "1" })}`);
		await press(question.$(`button=${text("confirm.ok")}`));
		await eventually(readRows, []);
		await eventually(readSavedFromSettings, []);
		await eventually(readNoteFromSettings, bothIn(BLUE));
		assert.equal(await inMainWindow(() => obsidianPage.read(NOTE)), MARKDOWN);
	});

	it("comes back with Undo", async () => {
		await press($(`.notice-cta=${text("vault.undoRewrite")}`));
		await eventually(readRows, ["Recipe"]);
		await eventually(readSavedFromSettings, [`recipe ${RED}`]);
		await eventually(readNoteFromSettings, bothIn(RED));
	});
});
