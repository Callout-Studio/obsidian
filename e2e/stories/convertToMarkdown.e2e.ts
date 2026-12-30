/**
 * e2e/stories/convertToMarkdown.e2e.ts — Convert to standard Markdown: the review in the
 * sidebar, what is chosen and rewritten in it, notes that change under it, and then the
 * notes themselves, byte for byte.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { Key } from "webdriverio";
import { obsidianPage } from "wdio-obsidian-service";
import { closeWelcome } from "../support/firstLaunch";
import { closeDrawer, openNote, readSource, showNote } from "../support/notes";
import { dismissNotices, noticeSays } from "../support/notices";
import { answerQuestion } from "../support/questions";
import { openSettings, pressRowButton, settingsAreClosed } from "../support/settingsScreen";
import { eventually, press, readTexts, story, text } from "../support/story";

const VIEW = ".workspace-leaf-content[data-type=callout-studio-portable-conversion]";
const RECIPE = "## [!recipe] Soup\n\nSee [!tip]{this **one**} and [!warning].\n\n> [!note] A block stays\n";
const NOTES: Record<string, string> = {
	"Recipe.md": RECIPE,
	"Links.md": "[[Recipe#[!recipe] Soup]]\r\n`[!tip]{code}` [!tip]{two}\r\n",
	"Plain.md": "Nothing here",
};

/** The rows of the review: what is there, and what it becomes. */
const readRows = (): Promise<string[]> =>
	browser.execute(
		(view): string[] =>
			Array.from(document.querySelectorAll(`${view} .cs-portable-row`)).map((row) =>
				["before", "after"]
					.map((side) => row.querySelector(`.cs-portable-${side}`)?.textContent ?? "…")
					.join(" → "),
			),
		VIEW,
	);

const ROWS = [
	"[!tip]{two} → two",
	"## [!recipe] Soup → ## Soup",
	"[!tip]{this **one**} → this **one**",
	"[!warning] → warning",
];

const row = (before: string): string =>
	`//*[contains(@class, "cs-portable-row ")][.//*[contains(@class, "cs-portable-before")][normalize-space()="${before}"]]`;
const tick = (before: string): Promise<void> => press($(`${row(before)}//input[@type="checkbox"]`));
const convert = (): Promise<void> => press($(VIEW).$(`button=${text("portable.convertSelected")}`));
const EDITING = `${VIEW} .cs-portable-custom-editor textarea`;

/** Press what a row becomes, and type something else there. */
async function edit(before: string, words: string): Promise<void> {
	await press($(`${row(before)}//*[contains(@class, "cs-portable-after-button")]`));
	await $(EDITING).waitForDisplayed();
	await browser.keys([Key.Ctrl, "a"]);
	await browser.keys([...words]);
}

/** The note in front, and which of the pills in it are lit up. */
const readLit = (): Promise<string> =>
	browser.executeObsidian(({ app }) => {
		const pills = Array.from(document.querySelectorAll(".mod-root .markdown-source-view .cs-inline-callout"));
		const lit = pills.map((pill) => (pill.closest(".cs-callout-flash, .cs-callout-flash-mark") ? "lit" : "-"));
		return `${app.workspace.getActiveFile()?.path}: ${lit.join(" ")}`;
	});

/** Open the review from the settings, or bring it back in front. */
async function showReview(): Promise<void> {
	await openSettings();
	await pressRowButton(text("portable.title"));
	await settingsAreClosed();
}

const readShownRows = (): Promise<string[]> => readTexts(`${VIEW} .cs-portable-row`);
const readSummary = async (): Promise<string> => (await readTexts(`${VIEW} .cs-portable-summary-text`)).join(" ");
const readNotes = async (): Promise<Record<string, string>> =>
	Object.fromEntries(
		await Promise.all(Object.keys(NOTES).map(async (path) => [path, await obsidianPage.read(path)])),
	) as Record<string, string>;

story("Converting callouts to standard Markdown", () => {
	it("lists what it would change, and nothing in code or in a block callout", async () => {
		await closeWelcome();
		for (const [path, markdown] of Object.entries(NOTES)) await obsidianPage.write(path, markdown);
		await openNote("Open.md", "Words", "live preview");
		await openSettings();
		await pressRowButton(text("portable.title"));
		await settingsAreClosed();
		await eventually(
			async () => (await readRows()).filter((change) => !change.includes("[[")).sort(),
			[...ROWS].sort(),
		);
		assert.deepEqual(await readNotes(), NOTES);
	});

	it("follows a note that changes while the review is open", async () => {
		await obsidianPage.write("Plain.md", "Now [!info]{here}");
		await eventually(async () => (await readRows()).includes("[!info]{here} → here"), true);
		await obsidianPage.write("Plain.md", NOTES["Plain.md"]!);
		await eventually(async () => (await readRows()).includes("[!info]{here} → here"), false);
	});

	it("converts nothing when nothing is chosen, and says so", async () => {
		const all = $(
			`${VIEW} .cs-portable-convert-row ~ * input[type=checkbox], ${VIEW} [aria-label="${text("portable.selectNone")}"]`,
		);
		await press(all);
		await convert();
		await noticeSays(text("portable.blockedNothingSelected"));
		await press($(`${VIEW} [aria-label="${text("portable.selectAll")}"]`));
		await eventually(async () => (await readSummary()).includes("4 of 4"), true);
	});

	it("opens the note and lights up the callout of a row, also the second of two that are the same", async () => {
		await obsidianPage.write("Twice.md", "[!tip]{two} and\n\n[!info]{x} [!info]{x}\n");
		await eventually(async () => (await readRows()).filter((change) => change === "[!info]{x} → x").length, 2);
		await press($(`(${row("[!info]{x}")})[2]//*[contains(@class, "cs-portable-source")]`));
		await eventually(readLit, "Twice.md: - - lit");
		await showReview();
		await obsidianPage.write("Twice.md", "");
		await eventually(async () => (await readRows()).length, ROWS.length + 1);
	});

	it("keeps a folded note folded while the review reads the vault again", async () => {
		const fold = $(VIEW).$(
			`.//*[contains(@class, "cs-sidebar-file-head")][.//*[normalize-space()="Recipe"]]/*[contains(@class, "cs-sidebar-fold")]`,
		);
		const before = (await readShownRows()).length;
		await press(fold);
		await eventually(async () => (await readShownRows()).length < before, true);
		const folded = (await readShownRows()).length;
		await obsidianPage.write("Plain.md", "Now [!info]{here}");
		await eventually(async () => (await readShownRows()).length, folded + 1);
		await obsidianPage.write("Plain.md", NOTES["Plain.md"]!);
		await press(fold);
		await eventually(async () => (await readShownRows()).length, before);
	});

	it("takes a replacement of the user's own: Enter keeps it, Esc does not", async () => {
		await edit("[!warning]", "nothing");
		await browser.keys(Key.Escape);
		await eventually(async () => (await readRows()).includes("[!warning] → warning"), true);
		await edit("[!warning]", "careful!");
		await browser.keys(Key.Enter);
		await eventually(async () => (await readRows()).includes("[!warning] → careful!"), true);
	});

	it("does not convert while a replacement is being typed, and keeps it on a click outside", async () => {
		await edit("[!tip]{this **one**}", "that one");
		await browser.execute((view) => {
			document.querySelector<HTMLElement>(`${view} .cs-portable-convert-row button`)!.click();
		}, VIEW);
		await noticeSays(text("portable.blockedEditing"));
		await dismissNotices();
		// Closing the notice was a click outside the field, which keeps what was typed.
		await eventually(async () => (await readRows()).includes("[!tip]{this **one**} → that one"), true);
		await edit("[!tip]{this **one**}", "this **one**");
		await browser.keys(Key.Enter);
		await eventually(async () => (await readRows()).includes("[!tip]{this **one**} → this **one**"), true);
	});

	it("moves the links along with a heading that gets words of its own, and back again", async () => {
		await edit("## [!recipe] Soup", "Stew");
		await browser.keys(Key.Enter);
		await eventually(
			async () => (await readRows()).filter((change) => /Soup/.test(change)),
			["[[Recipe#[!recipe] Soup]] → [[Recipe#Stew]]", "## [!recipe] Soup → ## Stew"],
		);
		const restore = $(`${row("## [!recipe] Soup")}//*[@data-action="restore"]`);
		await $(row("## [!recipe] Soup")).moveTo();
		await press(restore);
		await eventually(async () => (await readRows()).includes("[[Recipe#[!recipe] Soup]] → [[Recipe#Soup]]"), true);
	});

	it("leaves the links alone when their heading is not ticked", async () => {
		const link = "[[Recipe#[!recipe] Soup]] → [[Recipe#Soup]]";
		await tick("## [!recipe] Soup");
		await eventually(async () => (await readRows()).includes(link), false);
		await tick("## [!recipe] Soup");
		await eventually(async () => (await readRows()).includes(link), true);
	});

	it("changes the notes only after a yes, and only what is ticked", async () => {
		await tick("[!tip]{two}");
		await eventually(async () => (await readSummary()).includes("3 of 4"), true);
		await convert();
		await answerQuestion(text("confirm.cancel"));
		assert.deepEqual(await readNotes(), NOTES);
		await convert();
		await answerQuestion(text("portable.confirmAction"));
		await eventually(readNotes, {
			...NOTES,
			"Recipe.md": "## Soup\n\nSee this **one** and careful!.\n\n> [!note] A block stays\n",
			"Links.md": "[[Recipe#Soup]]\r\n`[!tip]{code}` [!tip]{two}\r\n",
		});
		await dismissNotices();
		await eventually(readRows, ["[!tip]{two} → two"]);
	});

	it("has one review, however often it is opened", async () => {
		await showReview();
		await showReview();
		assert.equal(
			await browser.executeObsidian(
				({ app }) => app.workspace.getLeavesOfType("callout-studio-portable-conversion").length,
			),
			1,
		);
	});

	it("explains what becomes of each form, in a window that changes nothing", async () => {
		const chosen = await readSummary();
		await press($(VIEW).$(`aria/${text("portable.help")}`));
		await eventually(async () => (await readTexts(".modal tbody tr")).length, 4);
		await browser.keys(Key.Escape);
		await $(".modal").waitForExist({ reverse: true });
		assert.equal(await readSummary(), chosen);
	});

	it("lets one of two headings that a link could not tell apart be chosen, and not both", async () => {
		await obsidianPage.write("Same.md", "# Same [!tip]\n\n# Same [!warning]\n\n[[#Same tip]] [[#Same warning]]");
		const [first, second] = ["# Same [!tip]", "# Same [!warning]"] as const;
		await eventually(async () => (await readRows()).filter((change) => change.startsWith("# ")).length, 2);
		const readTicks = async (): Promise<boolean[]> => [
			await $(`${row(first)}//input[@type="checkbox"]`).isSelected(),
			await $(`${row(second)}//input[@type="checkbox"]`).isSelected(),
		];
		assert.deepEqual(await readTicks(), [false, false]);
		await tick(first);
		await eventually(readTicks, [true, false]);
		await tick(second);
		await eventually(async () => (await $(VIEW).getText()).includes(text("portable.selectionConflict")), true);
		assert.deepEqual(await readTicks(), [true, false]);
	});

	it("shows what looks like HTML as it is written, and draws nothing of it", async () => {
		const html = 'See <img src="x" onerror="alert(1)"> <b>bold</b>';
		await obsidianPage.write("Html.md", `[!note]{${html}}`);
		await eventually(async () => (await readRows()).includes(`[!note]{${html}} → ${html}`), true);
		assert.equal(await $(`${VIEW} .cs-portable-row img`).isExisting(), false);
	});

	it("waits for a note that is being typed in", async () => {
		await closeDrawer();
		await showNote("Links.md", "live preview");
		await browser.executeObsidian(({ app }) => {
			const { editor } = app.workspace.activeEditor!;
			editor!.replaceRange("[!info]{typed} ", { line: 0, ch: 0 });
		});
		await eventually(async () => (await readRows()).includes("[!info]{typed} → typed"), true);
		assert.ok((await readSource()).startsWith("[!info]{typed} "));
		assert.ok((await obsidianPage.read("Links.md")).startsWith("[!info]{typed} "));
	});
});
