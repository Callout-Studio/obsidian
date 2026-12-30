/**
 * e2e/stories/replaceAndRename.e2e.ts — everything that changes what is written in the
 * notes: Replace in vault, Convert uses to plain text, a new name or ID for a
 * callout, and the Undo of each. The notes are compared as they are on the disk.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { Key } from "webdriverio";
import { obsidianPage } from "wdio-obsidian-service";
import { addCallouts, ownCallout } from "../support/callouts";
import {
	addId,
	cancelCallout,
	editorIsClosed,
	pressEditCallout,
	pressSaveCallout,
	readIds,
	removeId,
	saveCallout,
	typeName,
} from "../support/calloutEditor";
import { readSavedCallouts } from "../support/dataFile";
import { closeWelcome } from "../support/firstLaunch";
import { readSource, showNote } from "../support/notes";
import { answerNoteQuestion, answerQuestion, readNoteQuestion } from "../support/questions";
import { pressMenuItem } from "../support/menu";
import { dismissNotices, noticeSays } from "../support/notices";
import { chooseFromRowMenu, inMainWindow, leavePage, openPage, openSettings } from "../support/settingsScreen";
import { eventually, press, readTexts, story, text, typeInto } from "../support/story";

const RECIPE = "Every form.md";
const NOTES: Record<string, string> = {
	[RECIPE]: [
		"---",
		"type: '[!recipe]'",
		"---",
		"> [!recipe] Recipe",
		"> One [!recipe|red]{word} and `[!recipe]`.",
		"",
		"## [!recipe] Recipe",
		"## [!food]",
		"",
		"> [!recipe]+ My own title",
		"> > [!food]- Food",
		"> > text",
		"",
		"```",
		"> [!recipe] Recipe",
		"```",
		"\\[!recipe] [[Note [!recipe]]] [!recipe](https://a.b) %%[!recipe]%% $[!recipe]$",
		"[!recipes] [!recipe-book]",
		"",
	].join("\n"),
	"From Windows.md": "> [!recipe] Recipe\r\n> text\r\n\r\n[!recipe] end",
	"No line at the end.md": "[!RECIPE]",
	"Another.md": "> [!tip] Recipe",
};

/** What Replace with Warning makes of them. */
const REPLACED: Record<string, string> = {
	...NOTES,
	[RECIPE]: NOTES[RECIPE]!.replace(
		"> [!recipe] Recipe\n> One [!recipe|red]",
		"> [!warning] Warning\n> One [!warning|red]",
	)
		.replace("## [!recipe] Recipe\n## [!food]", "## [!warning] Warning\n## [!warning]")
		.replace("> [!recipe]+ My own title\n> > [!food]- Food", "> [!warning]+ My own title\n> > [!warning]- Food"),
	"From Windows.md": "> [!warning] Warning\r\n> text\r\n\r\n[!warning] end",
	"No line at the end.md": "[!warning]",
};

const PLAIN: Record<string, string> = {
	...NOTES,
	"From Windows.md": "Recipe\r\ntext\r\n\r\nrecipe end",
	"No line at the end.md": "RECIPE",
};

const REPLACE = ".modal.callout-studio-replace-modal";

async function openMyCallouts(): Promise<void> {
	await openSettings();
	await openPage(text("settings.myCalloutTypes"));
}

/** The notes as they are on the disk. */
async function readNotes(): Promise<Record<string, string>> {
	return inMainWindow(() =>
		browser.executeObsidian(async ({ app }, paths) => {
			const texts = await Promise.all(paths.map((path) => app.vault.adapter.read(path)));
			return Object.fromEntries(paths.map((path, i) => [path, texts[i]!]));
		}, Object.keys(NOTES)),
	);
}

async function writeNotes(): Promise<void> {
	await inMainWindow(() =>
		browser.executeObsidian(async ({ app }, notes) => {
			for (const [path, markdown] of Object.entries(notes)) await app.vault.adapter.write(path, markdown);
		}, NOTES),
	);
}

const notesAre = (expected: Record<string, string>): Promise<void> => eventually(readNotes, expected);
const pressUndo = (): Promise<void> => press($(`.notice-cta=${text("vault.undoRewrite")}`));
const readSavedIds = (): Promise<string[][]> =>
	inMainWindow(async () => (await readSavedCallouts()).map(({ id, aliases }) => [id, ...(aliases ?? [])]));

/** Open the window Replace in vault, and choose Warning in it. */
async function chooseWarning(): Promise<void> {
	await chooseFromRowMenu("Recipe", text("settings.replaceAction"));
	await typeInto($(`${REPLACE} input`), "warning");
	await browser.keys(Key.Enter);
}

const pressReplace = (): Promise<void> => press($(REPLACE).$(`button=${text("vault.confirmReplace")}`));

async function replaceWithWarning(): Promise<void> {
	await chooseWarning();
	await pressReplace();
}

async function convertRecipe(): Promise<void> {
	await chooseFromRowMenu("Recipe", text("settings.convertUsesAction"));
	await answerQuestion(text("convertModal.confirm"));
}

/** Make the note at `path` one that cannot be written, as a file another program holds is. */
const failWriting = (path: string): Promise<void> =>
	inMainWindow(() =>
		browser.executeObsidian(({ app }, locked) => {
			const process = app.vault.process.bind(app.vault);
			app.vault.process = (file, change) =>
				file.path === locked ? Promise.reject(new Error("locked")) : process(file, change);
		}, path),
	);

const repairWriting = (): Promise<void> =>
	inMainWindow(() =>
		browser.executeObsidian(({ app }) => {
			delete (app.vault as Partial<typeof app.vault>).process;
		}),
	);

const writeMeals = (markdown: string): Promise<void> => inMainWindow(() => obsidianPage.write("Meals.md", markdown));
const readMeals = (): Promise<string> => inMainWindow(() => obsidianPage.read("Meals.md"));

async function readTwoNotes(): Promise<string[]> {
	const notes = await readNotes();
	return [notes["From Windows.md"]!, notes["No line at the end.md"]!];
}

story("Changing what is written in the notes", () => {
	it("replaces a callout in every note, and nothing that only looks like one", async () => {
		await closeWelcome();
		await addCallouts(ownCallout("recipe", "Recipe", ["food"]));
		await browser.executeObsidian(async ({ app }, notes) => {
			for (const [path, markdown] of Object.entries(notes)) await app.vault.create(path, markdown);
		}, NOTES);
		await showNote("No line at the end.md", "live preview");
		await openMyCallouts();
		await replaceWithWarning();
		await notesAre(REPLACED);
	});

	it("puts every byte back with Undo", async () => {
		await pressUndo();
		await notesAre(NOTES);
	});

	it("replaces nothing until a callout is chosen, and offers all but itself", async () => {
		await chooseFromRowMenu("Recipe", text("settings.replaceAction"));
		await eventually(
			() => readTexts(`${REPLACE} .modal-content > p`),
			[text("vault.replacePromptInUse", { name: "Recipe", count: "9", files: "3" })],
		);
		await press($(REPLACE).$(`button=${text("vault.confirmReplace")}`));
		await noticeSays(text("replaceModal.chooseFirstReplace"));
		assert.equal((await readTexts(`${REPLACE} .cs-row-name`)).includes("Recipe"), false);
		await typeInto($(`${REPLACE} input`), "no such callout");
		await eventually(() => readTexts(`${REPLACE} .cs-row-name`), []);
		await eventually(
			async () =>
				(await $(REPLACE).getText()).includes(text("calloutPicker.noMatches", { query: "no such callout" })),
			true,
		);
		await typeInto($(`${REPLACE} input`), "");
		await browser.keys([Key.ArrowDown, Key.ArrowDown]);
		const second = (await readTexts(`${REPLACE} .cs-row-name`))[1]!;
		await eventually(() => readTexts(`${REPLACE} .is-selected .cs-row-name`), [second]);
		await browser.keys(Key.Escape);
		await $(REPLACE).waitForExist({ reverse: true });
		await notesAre(NOTES);
	});

	it("leaves a note alone in Undo when it was changed since", async () => {
		await replaceWithWarning();
		await notesAre(REPLACED);
		await inMainWindow(() =>
			browser.executeObsidian(({ app }) => app.vault.adapter.write("From Windows.md", "mine")),
		);
		await pressUndo();
		await notesAre({ ...NOTES, "From Windows.md": "mine" });
		await noticeSays(text("vault.undoPartial", { count: "2", skipped: "1" }));
		await writeNotes();
	});

	it("converts its uses to plain text, and back", async () => {
		await convertRecipe();
		await eventually(
			async (): Promise<Record<string, string>> => ({ ...(await readNotes()), [RECIPE]: NOTES[RECIPE]! }),
			PLAIN,
		);
		assert.match((await readNotes())[RECIPE]!, /^\[!recipes\] \[!recipe-book\]$/m);
		await pressUndo();
		await notesAre(NOTES);
	});

	it("reports a note that cannot be written, changes the others, and finishes the next time", async () => {
		await failWriting("From Windows.md");
		await convertRecipe();
		await noticeSays(text("notice.calloutDeleteIncomplete"));
		await eventually(readTwoNotes, [NOTES["From Windows.md"], PLAIN["No line at the end.md"]]);
		await repairWriting();
		await convertRecipe();
		await eventually(readTwoNotes, [PLAIN["From Windows.md"], PLAIN["No line at the end.md"]]);
		await dismissNotices();
		await writeNotes();
	});

	it("keeps what is being typed in an open note", async () => {
		await chooseWarning();
		await inMainWindow(() =>
			browser.executeObsidian(({ app }) =>
				app.workspace.activeEditor!.editor!.replaceRange("typed ", { line: 0, ch: 0 }),
			),
		);
		await pressReplace();
		await inMainWindow(() => eventually(readSource, "typed [!warning]"));
		await eventually(async () => (await readNotes())["No line at the end.md"], "typed [!warning]");
		await dismissNotices();
		await writeNotes();
	});

	it("asks about the notes when a new name brings a new ID, and saves nothing on Cancel", async () => {
		await pressEditCallout("Recipe");
		await typeName("Dinner");
		await pressSaveCallout();
		assert.deepEqual(
			(await readNoteQuestion())[0],
			text("noteChanges.changeRenamed", {
				old: "Recipe",
				new: "Dinner",
				oldId: "recipe",
				newId: "dinner",
			}),
		);
		await answerNoteQuestion("cancel");
		assert.deepEqual(await readSavedIds(), [["recipe", "food"]]);
		await notesAre(NOTES);
	});

	it("leaves the notes when it is told to", async () => {
		await pressSaveCallout();
		await answerNoteQuestion("leave");
		await editorIsClosed();
		await eventually(readSavedIds, [["dinner", "food"]]);
		await notesAre(NOTES);
	});

	it("changes the notes when it is told to, titles too", async () => {
		await renameBack();
		await pressEditCallout("Recipe");
		await typeName("Dinner");
		await pressSaveCallout();
		await answerNoteQuestion("change");
		await editorIsClosed();
		await eventually(readSavedIds, [["dinner", "food"]]);
		await notesAre({
			...NOTES,
			[RECIPE]: NOTES[RECIPE]!.replace(
				"> [!recipe] Recipe\n> One [!recipe|red]",
				"> [!dinner] Dinner\n> One [!dinner|red]",
			)
				.replace("## [!recipe] Recipe\n", "## [!dinner] Dinner\n")
				.replace("> [!recipe]+ My own title", "> [!dinner]+ My own title"),
			"From Windows.md": "> [!dinner] Dinner\r\n> text\r\n\r\n[!dinner] end",
			"No line at the end.md": "[!dinner]",
		});
	});

	it("puts the notes back with one Undo, and leaves the new name", async () => {
		await pressUndo();
		await notesAre(NOTES);
		assert.deepEqual(await readSavedIds(), [["dinner", "food"]]);
		await dismissNotices();
	});

	it("asks when an ID that is used is taken off", async () => {
		await pressEditCallout("Dinner");
		assert.deepEqual(await readIds(), ["dinner", "food"]);
		await removeId("food");
		await pressSaveCallout();
		assert.equal((await readNoteQuestion())[0], text("noteChanges.changeRemoved", { id: "food" }));
		await answerNoteQuestion("change");
		await editorIsClosed();
		await eventually(readSavedIds, [["dinner"]]);
		await eventually(async () => (await readNotes())[RECIPE]!.includes("[!food]"), false);
		await dismissNotices();
	});

	it("asks nothing when no note uses it", async () => {
		await pressEditCallout("Dinner");
		await addId("unused");
		await saveCallout();
		await eventually(readSavedIds, [["dinner", "unused"]]);
		await pressEditCallout("Dinner");
		await removeId("unused");
		await saveCallout();
		await eventually(readSavedIds, [["dinner"]]);
	});

	it("asks once about several IDs, and moves them all to the one that is picked", async () => {
		await inMainWindow(() => addCallouts(ownCallout("meal", "Meal", ["lunch", "supper", "brunch"])));
		await writeMeals("> [!lunch] Meal\n\n## [!supper] Mine\n\n[!meal] [!brunch]");

		await pressEditCallout("Meal");
		await removeId("lunch");
		await removeId("supper");
		await pressSaveCallout();
		const [change, reach] = await readNoteQuestion();
		assert.equal(change, text("noteChanges.changeRemovedMany", { ids: "lunch, supper" }));
		const counts = {
			callouts: text("noteChanges.callouts", { count: "2" }),
			notes: text("noteChanges.notesOne"),
		};
		assert.ok(reach!.startsWith(text("noteChanges.affects", counts)), reach);
		await press($(".cs-note-change-target .dropdown"));
		await pressMenuItem("brunch");
		await answerNoteQuestion("change");
		await editorIsClosed();
		await eventually(readMeals, "> [!brunch] Brunch\n\n## [!brunch] Mine\n\n[!meal] [!brunch]");
		await dismissNotices();
	});

	it("changes only the titles when only the spelling of the name changed", async () => {
		await writeMeals("> [!brunch] Meal\n\n## [!meal] Mine\n\n[!meal] Meal");
		await pressEditCallout("Meal");
		await typeName("MEAL");
		await pressSaveCallout();
		assert.equal((await readNoteQuestion())[0], text("noteChanges.changeName", { old: "Meal", new: "MEAL" }));
		await answerNoteQuestion("change");
		await editorIsClosed();
		await eventually(readMeals, "> [!brunch] MEAL\n\n## [!meal] Mine\n\n[!meal] Meal");
		await dismissNotices();
	});

	it("asks the same when a built-in callout goes back to how it was", async () => {
		await leavePage();
		await openPage(text("settings.builtInCallouts"));
		await pressEditCallout("Tip");
		await addId("clue");
		await saveCallout();
		await inMainWindow(() => obsidianPage.write("Clue.md", "> [!clue]"));
		await chooseFromRowMenu("Tip", text("settings.resetAction"));
		await answerNoteQuestion("cancel");
		await pressEditCallout("Tip");
		assert.equal((await readIds()).includes("clue"), true);
		await cancelCallout();
		await chooseFromRowMenu("Tip", text("settings.resetAction"));
		assert.equal((await readNoteQuestion())[0], text("noteChanges.changeResetRemoved", { id: "clue" }));
		await answerNoteQuestion("change");
		await eventually(() => inMainWindow(() => obsidianPage.read("Clue.md")), "> [!tip]");
		await pressEditCallout("Tip");
		assert.equal((await readIds()).includes("clue"), false);
		await cancelCallout();
	});
});

/** Give the callout its first name again, without a question: no note uses the name it has. */
async function renameBack(): Promise<void> {
	await pressEditCallout("Dinner");
	await typeName("Recipe");
	await saveCallout();
	await eventually(readSavedIds, [["recipe", "food"]]);
}
