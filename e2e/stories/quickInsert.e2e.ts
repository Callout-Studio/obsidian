/**
 * e2e/stories/quickInsert.e2e.ts — the window Quick insert block callout: what it
 * finds, how it draws it, and what it writes in the note behind it.
 */
import { $, $$, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { Key } from "webdriverio";
import { addCallouts, ownCallout } from "../support/callouts";
import { readName, saveCallout, typeName } from "../support/calloutEditor";
import { readDrawn } from "../support/drawing";
import { closeWelcome } from "../support/firstLaunch";
import { pressMenuItem } from "../support/menu";
import { openNote, readSource, readWriting, showNote, undo, writeAt } from "../support/notes";
import { noticeSays } from "../support/notices";
import { eventually, eventuallyEach, isPhone, press, readTexts, story, text, typeInto } from "../support/story";

const WINDOW = ".modal.cs-quick-insert";
const ROW = `${WINDOW} .cs-qi-row`;
const SEARCH = `${WINDOW} input[type=search]`;
const OWN = [ownCallout("quiet", "Library Voice", ["shh"]), ownCallout("recipe", "Recipe")];

/** What a search finds, first to last. Each is drawn as the line that is written. */
const FOUND: Record<string, string[]> = {
	recipe: ["<block recipe: Recipe>"],
	// By another of its IDs, and by the start of one: found and written as that ID.
	tldr: ["<block tldr: Tldr>"],
	" TLDR ": ["<block tldr: Tldr>"],
	sh: ["<block shh: Shh>"],
	// By a part of its name: its own ID.
	voice: ["<block quiet: Library Voice>"],
	"no such callout": [],
};

/** What Insert does to the text. */
const INSERT: Record<string, string> = {
	"a\n\n‸\n\nb": "a\n\n> [!quiet] Library Voice\n> ‸\n\nb",
	"one ‸two\n\nnext": "> [!quiet] Library Voice‸\n> one two\n\nnext",
	"one\n‸two\n\nthree‸\n\nnext": "one\n\n> [!quiet] Library Voice‸\n> two\n>\n> three\n\nnext",
	"- one\n\t- ‸two": "> [!quiet] Library Voice‸\n> - one\n> \t- two",
	"> quote ‸here": "> > [!quiet] Library Voice‸\n> > quote here",
	"> [!tip] T\n> body‸": "> [!tip] T\n> > [!quiet] Library Voice‸\n> > body",
	"> [!tip] ‸T\n> body": "> [!quiet] Library Voice‸\n> > [!tip] T\n> > body",
	"```\nlet ‸x;\n```": "> [!quiet] Library Voice‸\n> ```\n> let x;\n> ```",
	"---\ntitle: T\n---\n‸": "---\ntitle: T\n---\n> [!quiet] Library Voice\n> ‸",
};

async function openQuickInsert(): Promise<void> {
	await browser.executeObsidianCommand("callout-studio:open-quick-insert");
	await $(WINDOW).waitForDisplayed();
}

async function closeQuickInsert(): Promise<void> {
	await browser.keys(Key.Escape);
	await $(WINDOW).waitForExist({ reverse: true });
}

const readFound = (): Promise<string[]> => readDrawn(`${ROW} .callout`);

const chooseSource = async (source: string): Promise<void> => {
	await press($(`${WINDOW} .cs-quick-insert-filter`));
	await pressMenuItem(text(`quickInsert.source${source}`));
};

story("Quick insert", () => {
	it("opens from the ribbon", async () => {
		await closeWelcome();
		await addCallouts(...OWN);
		await writeAt("‸");
		if (await isPhone()) await openQuickInsert();
		else await press($(`.side-dock-ribbon-action[aria-label="${text("quickInsert.title")}"]`));
		await $(WINDOW).waitForDisplayed();
		// A phone's keyboard would hide the list, so there the field waits for a tap.
		assert.equal(await $(SEARCH).isFocused(), !(await isPhone()));
	});

	it("finds a callout by its name and each of its IDs, and draws the line it will write", async () => {
		await eventuallyEach(FOUND, async (words) => {
			await typeInto($(SEARCH), words);
			return readFound;
		});
		await eventually(() => readTexts(`${WINDOW} .suggestion-empty`), [text("quickInsert.noResults")]);
	});

	it("writes the one that was found, with the keyboard", async () => {
		await typeInto($(SEARCH), "tldr");
		await eventually(readFound, FOUND.tldr!);
		await browser.keys(Key.Enter);
		await $(WINDOW).waitForExist({ reverse: true });
		await eventually(readWriting, "> [!tldr] Tldr\n> ‸");
	});

	it("walks through the list with the arrows", async () => {
		await writeAt("‸");
		await openQuickInsert();
		await typeInto($(SEARCH), "t");
		await eventually(async () => (await readFound()).length > 2, true);
		await browser.keys([Key.ArrowDown]);
		await browser.keys([Key.ArrowDown]);
		const [second] = await readDrawn(`${ROW}.is-active .callout`);
		assert.equal(second, (await readFound())[1]);
		await browser.keys(Key.Enter);
		await $(WINDOW).waitForExist({ reverse: true });
		await eventually(async () => (await readSource()).split("\n")[0], asMarkdown(second!));
	});

	it("walks through the list with the arrows also under a mouse that rests on it", async () => {
		if (await isPhone()) return;
		await writeAt("‸");
		await openQuickInsert();
		const readActive = (): Promise<number> =>
			browser.execute(
				(rows) => Array.from(document.querySelectorAll(rows)).findIndex((row) => row.matches(".is-active")),
				ROW,
			);
		await $$(ROW)[1]!.moveTo();
		await eventually(readActive, 1);
		// Far enough for the list to move under the mouse.
		for (let row = 2; row < 12; row++) {
			await browser.keys(Key.ArrowDown);
			await browser.pause(50);
			assert.equal(await readActive(), row);
		}
		await closeQuickInsert();
	});

	it("puts what is at the cursor in the callout, and one Undo takes it back", async () => {
		await eventuallyEach(INSERT, async (row) => {
			await writeAt(row);
			await openQuickInsert();
			await typeInto($(SEARCH), "quiet");
			await press($(ROW).$(`aria/${text("quickInsert.insertAria", { name: "Library Voice" })}`));
			await $(WINDOW).waitForExist({ reverse: true });
			return readWriting;
		});
		await undo();
		await eventually(readSource, "---\ntitle: T\n---\n");
	});

	it("shows one source, and remembers it", async () => {
		await openQuickInsert();
		await chooseSource("User");
		const own = OWN.map(({ id, displayName }) => `<block ${id}: ${displayName}>`);
		await eventually(readFound, own);
		await closeQuickInsert();
		await openQuickInsert();
		await eventually(readFound, own);
	});

	// A new name takes the ID with it, while no note uses the callout.
	it("follows a callout that is changed from its list", async () => {
		await press($(`aria/${text("quickInsert.editAria", { name: "Recipe" })}`));
		await eventually(readName, "Recipe");
		await typeName("Dinner");
		await saveCallout();
		await eventually(readFound, ["<block dinner: Dinner>", "<block quiet: Library Voice>"]);
		await chooseSource("All");
		await eventually(async () => (await readFound()).length > 10, true);
	});

	it("draws a long list as it is scrolled", async () => {
		await addMany(80);
		await typeInto($(SEARCH), "many");
		await eventually(
			async () => (await readFound()).slice(0, 2),
			["<block many-1: Many 1>", "<block many-2: Many 2>"],
		);
		const atFirst = await $$(ROW).length;
		assert.ok(atFirst < 80, `it drew ${atFirst} rows at once`);
		await eventually(async () => {
			await browser.execute((row) => {
				Array.from(document.querySelectorAll(row)).at(-1)!.scrollIntoView();
			}, ROW);
			return $$(ROW).length;
		}, 80);
		await eventually(async () => (await readFound()).at(-1), "<block many-80: Many 80>");
		await closeQuickInsert();
	});

	it("says why, where there is nothing to write in", async () => {
		await openNote("Read.md", "text", "reading");
		await refusesFromTheStart("readingView");
		if (!(await isPhone())) {
			// In a pane at the side there is a note, but no place in it was chosen.
			await showNote("Read.md", "source");
			await browser.executeObsidianCommand("file-explorer:open");
			await refusesFromTheStart("noCursor");
		}
		await browser.executeObsidian(({ app }) => app.workspace.detachLeavesOfType("markdown"));
		await refusesFromTheStart("noEditor");
	});

	it("writes in no other note than the one it was opened from", async () => {
		await openNote("Other.md", "other", "source");
		await writeAt("text‸");
		await openQuickInsert();
		await browser.executeObsidian(async ({ app }) => {
			await app.workspace.getLeaf().openFile(app.vault.getFileByPath("Other.md")!);
		});
		await refuses("targetMoved");
		await closeQuickInsert();
		await eventually(readSource, "other");
	});
});

/** Insert is refused and says why, and the window stays open. */
async function refuses(reason: "readingView" | "noCursor" | "noEditor" | "targetMoved"): Promise<void> {
	await typeInto($(SEARCH), "quiet");
	await press($(ROW));
	await noticeSays(text(`quickInsert.${reason}`));
	assert.ok(await $(WINDOW).isDisplayed());
}

/** The window says why it cannot insert as soon as it opens. */
async function refusesFromTheStart(reason: "readingView" | "noCursor" | "noEditor"): Promise<void> {
	await openQuickInsert();
	await eventually(() => readTexts(`${WINDOW} .cs-quick-insert-hint`), [text(`quickInsert.${reason}Hint`)]);
	await refuses(reason);
	await closeQuickInsert();
}

const asMarkdown = (drawn: string): string => drawn.replace(/^<block (.+?): (.+)>$/, "> [!$1] $2");

async function addMany(count: number): Promise<void> {
	await addCallouts(...Array.from({ length: count }, (_, i) => ownCallout(`many-${i + 1}`, `Many ${i + 1}`)));
}
