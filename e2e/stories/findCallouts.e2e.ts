/**
 * e2e/stories/findCallouts.e2e.ts — the tab Find callouts: which callouts it lists,
 * how it follows the notes while they change, and how it goes to one of them.
 */
import { $, $$, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { Key } from "webdriverio";
import { obsidianPage } from "wdio-obsidian-service";
import { addCallouts, ownCallout } from "../support/callouts";
import { readDrawn } from "../support/drawing";
import { closeWelcome } from "../support/firstLaunch";
import { chooseByTyping } from "../support/listField";
import { pressMenuItem, readMenu } from "../support/menu";
import { closeDrawer, focusNote, type NoteMode, openNote, showNote } from "../support/notes";
import { openPage, openRowMenu, openSettings, settingsAreClosed } from "../support/settingsScreen";
import { eventually, eventuallyEach, isPhone, press, readTexts, story, text } from "../support/story";

const TAB = ".cs-occurrences-view";

/** Callouts of every form, and what only looks like one. */
const NOTES = {
	"Trip.md": [
		"---",
		"title: '[!tip] in a property'",
		"---",
		"## [!quiet] Packing",
		"Take a [!tip|red]{towel} and `[!tip]` and $[!tip]$.",
		"",
		"> [!shh]- In the library",
		"> > [!note] Inside",
		"> > text",
		"",
		"```",
		"> [!tip] in code",
		"```",
		"%% [!tip] in a comment %%",
	].join("\n"),
	"Folder/Food.md": "> [!recipe] Soup\n> Boil it.\n\n[!mystery]",
	"Plain.md": "no callouts",
};
const TRIP = [
	"4 Heading: ## [!quiet] Packing",
	"5 Inline: Take a [!tip|red]{towel} and `[!tip]` and $[!tip]$.",
	"7 Block: > [!shh]- In the library",
	"8 Block: > > [!note] Inside > > text",
];
const FOOD = ["1 Block: > [!recipe] Soup > Boil it.", "4 Inline: [!mystery]"];

/** What glows in styles.css: a drawn callout, or its text where it is not drawn. */
const LIT_DRAWING =
	".cs-callout-flash, .cs-callout-flash-line.cs-heading-callout, .cs-callout-flash-mark > .cs-inline-callout";
/** What lights up when the callout on a line of Trip.md is pressed. */
const LIT = {
	"live preview": {
		4: ["<heading quiet: Packing>"],
		5: ["<inline tip|red: towel>"],
		7: ["<folded block shh: In the library>"],
		// It is inside a folded one, so what is on screen is lit.
		8: ["<folded block shh: In the library>"],
	},
	source: {
		4: ["## [!quiet] Packing"],
		5: ["[!tip|red]{towel}"],
		7: ["> [!shh]- In the library", "> > [!note] Inside", "> > text"],
		8: ["> > [!note] Inside", "> > text"],
	},
};

const readLitDrawing = (): Promise<string[]> => readDrawn(LIT_DRAWING);
/** In source, a callout in a sentence is lit in a few pieces, one for each colour of the text. */
const readLitText = async (): Promise<string[]> => {
	const pieces = await readTexts(".cs-callout-flash-text");
	return pieces.length > 0 ? [pieces.join("")] : readTexts(".cs-callout-flash-line");
};

/** Open the tab; on a phone, slide its drawer over the note, once it is not on its way out. */
async function openTab(): Promise<void> {
	await closeDrawer();
	await browser.executeObsidianCommand("callout-studio:show-callout-occurrences");
	await $(TAB).waitForDisplayed();
}

/** What the tab lists: each note, and in it the line, the format and the text of each callout. */
async function readList(): Promise<Record<string, string[]>> {
	return browser.execute((tab) => {
		const textOf = (el: Element, css: string): string => el.querySelector(css)?.textContent ?? "";
		const linesOf = (el: Element): string => {
			const lines = Array.from(el.querySelectorAll(".cs-occurrences-excerpt-line"));
			const parts = lines.length > 0 ? lines : [el.querySelector(".cs-occurrences-excerpt")!];
			return parts.map((part) => part.textContent).join(" ");
		};
		return Object.fromEntries(
			Array.from(document.querySelectorAll<HTMLElement>(`${tab} .cs-sidebar-file`)).map((note) => [
				note.dataset.path!,
				Array.from(note.querySelectorAll(".cs-occurrences-result")).map(
					(row) =>
						textOf(row, ".cs-sidebar-location").replace("Line ", "").replace(" · ", " ") +
						`: ${linesOf(row)}`,
				),
			]),
		);
	}, TAB);
}

const lists = (expected: Record<string, string[]>): Promise<void> => eventually(readList, expected);

/** Choose a type by what is typed for it, as a user does. */
const chooseType = (words: string, name: string): Promise<void> =>
	chooseByTyping($(`${TAB} .cs-occurrences-picker`), words, name);

async function chooseFormat(name: string): Promise<void> {
	await press($(`${TAB}`).$(`aria/${text("usage.filterFormat")}`));
	await pressMenuItem(name);
}

/** The row of the callout on `line` of the note. In one step, because the list can be drawn again meanwhile. */
const row = (path: string, line: number) =>
	$(
		`//*[contains(@class, "cs-occurrences-view")]//*[@data-path="${path}"]` +
			`//button[contains(@class, "cs-occurrences-result")][.//*[starts-with(text(), "Line ${line} ")]]`,
	);

/** Put the cursor in the note, which need not have the keyboard. */
const moveCursor = (line: number, ch: number): Promise<void> =>
	browser.executeObsidian(
		({ app, obsidian }, ...at) => {
			const { view } = app.workspace.getMostRecentLeaf()!;
			if (view instanceof obsidian.MarkdownView) view.editor.setCursor(...at);
		},
		line,
		ch,
	);

const readCursorLine = (): Promise<number | null> =>
	browser.executeObsidian(({ app, obsidian }) => {
		const { view } = app.workspace.getMostRecentLeaf()!;
		return view instanceof obsidian.MarkdownView ? view.editor.getCursor().line : null;
	});

const scrollToEnd = (): Promise<void> =>
	browser.execute((tab) => {
		const list = document.querySelector(`${tab} .cs-occurrences-scroll`)!;
		list.scrollTop = list.scrollHeight;
	}, TAB);

/** The notes whose name is marked as open, and on screen. */
const readActiveNotes = (): Promise<string[]> =>
	browser.execute((tab) => {
		const list = document.querySelector(`${tab} .cs-occurrences-scroll`)!.getBoundingClientRect();
		return Array.from(document.querySelectorAll<HTMLElement>(`${tab} .cs-sidebar-file`))
			.filter((note) => note.querySelector(".search-result-file-title.is-active"))
			.filter((note) => {
				const { top } = note.getBoundingClientRect();
				return top >= list.top - 1 && top < list.bottom;
			})
			.map((note) => note.dataset.path!);
	}, TAB);

/** Make Obsidian fail to read the note at `path`, as for a file that is locked. */
const breakReading = (path: string): Promise<void> =>
	browser.executeObsidian(({ app }, broken) => {
		const read = app.vault.cachedRead.bind(app.vault);
		app.vault.cachedRead = (file) => (file.path === broken ? Promise.reject(new Error("locked")) : read(file));
	}, path);

const repairReading = (): Promise<void> =>
	browser.executeObsidian(({ app }) => {
		delete (app.vault as Partial<typeof app.vault>).cachedRead;
	});

const readOpenNote = (): Promise<string | undefined> =>
	browser.executeObsidian(({ app }) => app.workspace.getActiveFile()?.path);

/** The callouts whose row is marked as the one the cursor is in. */
const readMarked = (): Promise<string[]> =>
	browser.execute(
		(tab) =>
			Array.from(document.querySelectorAll(`${tab} [aria-current=true] .cs-occurrences-excerpt`)).map(
				(el) => el.textContent ?? "",
			),
		TAB,
	);

story("Find callouts", () => {
	it("lists every callout in the vault, and nothing that only looks like one", async () => {
		await closeWelcome();
		await addCallouts(ownCallout("quiet", "Library Voice", ["shh"]), ownCallout("recipe", "Recipe"));
		for (const [path, markdown] of Object.entries(NOTES)) await obsidianPage.write(path, markdown);
		await showNote("Plain.md", "live preview");
		await openTab();
		await lists({ "Folder/Food.md": FOOD, "Trip.md": TRIP });
		await eventually(
			() => $(`${TAB} .cs-occurrences-summary`).getText(),
			text("usage.summary", { count: "6", files: "2" }),
		);
	});

	it("shows one type, by any of its IDs, and one format", async () => {
		await chooseType("voice", "Library Voice");
		await lists({ "Trip.md": [TRIP[0]!, TRIP[2]!] });
		await chooseFormat(text("vaultStats.roleHeading"));
		await lists({ "Trip.md": [TRIP[0]!] });
		await chooseType("myst", "mystery");
		await lists({});
		await eventually(() => $(`${TAB} .search-empty-state`).getText(), text("usage.empty"));
		await chooseFormat(text("usage.allRoles"));
		await lists({ "Folder/Food.md": [FOOD[1]!] });
	});

	it("keeps the choice after Obsidian starts again", async () => {
		// Obsidian saves where everything is a moment later.
		await browser.executeObsidian(({ app }) => app.workspace.requestSaveLayout.run());
		await browser.reloadObsidian();
		await browser.executeObsidian(async ({ app }) => {
			await app.workspace.revealLeaf(app.workspace.getLeavesOfType("callout-studio-occurrences")[0]!);
		});
		await lists({ "Folder/Food.md": [FOOD[1]!] });
		await chooseType("all", text("usage.allTypes"));
		await lists({ "Folder/Food.md": FOOD, "Trip.md": TRIP });
	});

	it("goes to a callout, lights it up, and leaves the cursor where it was", async () => {
		await showNote("Plain.md", "live preview");
		await openTab();
		await press(row("Trip.md", 7));
		await eventually(readOpenNote, "Trip.md");
		await $("[class*=cs-callout-flash]").waitForExist();
		await eventually(readMarked, ["> [!shh]- In the library"]);
		// A phone's drawer is over the note, so it goes away.
		if (await isPhone()) await $(TAB).waitForDisplayed({ reverse: true });
		await moveCursor(4, 0);
		await openTab();
		await press(row("Trip.md", 8));
		await eventually(readMarked, ["> > [!note] Inside> > text"]);
		assert.equal(await readCursorLine(), 4);
	});

	it("lights up that callout and nothing beside it", async () => {
		for (const [mode, lit] of Object.entries(LIT) as [NoteMode, Record<string, string[]>][]) {
			await showNote("Trip.md", mode);
			await eventuallyEach(lit, async (line) => {
				await openTab();
				await press(row("Trip.md", Number(line)));
				return mode === "source" ? readLitText : readLitDrawing;
			});
		}
		await openNote("Nested.md", "\n\n> [!tip] Outer\n> > [!note] Inner", "live preview");
		await openTab();
		await press(row("Nested.md", 4));
		await eventually(readLitDrawing, ["<block note: Inner>"]);
		await obsidianPage.delete("Nested.md");
	});

	it("opens a folded callout's section to show it", async () => {
		await openNote("Long.md", `# Top\n${"line\n".repeat(200)}> [!recipe] Far\n> text\n# Next`, "live preview");
		await browser.executeObsidian(({ app }) => {
			const { view } = app.workspace.getMostRecentLeaf()!;
			(view as unknown as { currentMode: { applyFoldInfo(info: object): void } }).currentMode.applyFoldInfo({
				folds: [{ from: 0, to: 202 }],
				lines: 204,
			});
		});
		await openTab();
		await press(row("Long.md", 202));
		await $(".workspace-leaf.mod-active .callout[data-callout=recipe]").waitForDisplayed();
		assert.ok(
			await $(".workspace-leaf.mod-active .callout[data-callout=recipe]").isDisplayed({ withinViewport: true }),
		);
		await obsidianPage.delete("Long.md");
	});

	it("follows what is typed, before it is saved", async () => {
		await showNote("Plain.md", "live preview");
		await focusNote();
		await browser.keys([Key.Ctrl, Key.End]);
		await browser.keys([Key.Enter, ..."[!recipe]{typed}"]);
		await eventually(async () => (await readList())["Plain.md"], ["2 Inline: [!recipe]{typed}"]);
	});

	it("marks the callout the cursor is in", async () => {
		await showNote("Trip.md", "source");
		await openTab();
		for (const [line, marked] of [
			[4, ["Take a [!tip|red]{towel} and `[!tip]` and $[!tip]$."]],
			[7, ["> > [!note] Inside> > text"]],
			[9, []],
		] as const) {
			await moveCursor(line, 8);
			await eventually(readMarked, [...marked]);
		}
	});

	it("follows notes that are renamed, changed from outside, and deleted", async () => {
		await browser.executeObsidian(async ({ app }) => {
			await app.fileManager.renameFile(app.vault.getFileByPath("Folder/Food.md")!, "Meals.md");
		});
		await eventually(async () => (await readList())["Meals.md"], FOOD);
		await browser.executeObsidian(({ app }) => app.vault.adapter.write("Meals.md", "> [!recipe] Cake"));
		await eventually(async () => (await readList())["Meals.md"], ["1 Block: > [!recipe] Cake"]);
		await obsidianPage.delete("Meals.md");
		await obsidianPage.delete("Plain.md");
		await lists({ "Trip.md": TRIP });
	});

	it("folds a note, and keeps it folded while the list changes", async () => {
		await openTab();
		const note = $(`${TAB} .cs-sidebar-file[data-path="Trip.md"]`);
		await press(note.$(".cs-sidebar-fold"));
		await note.$(".cs-sidebar-matches").waitForDisplayed({ reverse: true });
		await obsidianPage.write("Again.md", "> [!recipe] Pie");
		await eventually(async () => (await readList())["Again.md"], ["1 Block: > [!recipe] Pie"]);
		assert.equal(await note.$(".cs-sidebar-matches").isDisplayed(), false);
		await press(note.$(".cs-sidebar-fold"));
		await note.$(".cs-sidebar-matches").waitForDisplayed();
	});

	it("folds a note with Enter, and out again with Space", async () => {
		const fold = $(`${TAB} .cs-sidebar-file[data-path="Trip.md"] .cs-sidebar-fold`);
		const isOpen = (): Promise<string | null> => fold.getAttribute("aria-expanded");
		await browser.execute((arrow: HTMLElement) => arrow.focus(), await fold);
		await browser.keys(Key.Enter);
		await eventually(isOpen, "false");
		await browser.keys(Key.Space);
		await eventually(isOpen, "true");
	});

	it("draws a very long list as it is scrolled", async () => {
		for (const n of [1, 2, 3]) await obsidianPage.write(`Many ${n}.md`, "> [!recipe] One\n\n".repeat(150));
		await eventually(
			() => $(`${TAB} .cs-occurrences-summary`).getText(),
			text("usage.summary", { count: "455", files: "5" }),
		);
		const rows = () => $$(`${TAB} .cs-occurrences-result`).length;
		assert.equal(await rows(), 100);
		const last = (): Promise<boolean> => row("Trip.md", 5).isDisplayed();
		await eventually(() => scrollToEnd().then(rows), 455);
		// What is far from the screen is not drawn, so this row appears when the end does.
		await eventually(() => scrollToEnd().then(last), true);
		await press(row("Trip.md", 5));
		await eventually(readOpenNote, "Trip.md");
	});

	it("goes to the open note in the list, and marks its name", async () => {
		// On a phone the list is away while a note is open, and starts from its top again.
		if (await isPhone()) return;
		for (const path of ["Many 2.md", "Again.md", "Many 3.md"]) {
			await showNote(path, "live preview");
			await eventually(readActiveNotes, [path]);
		}
	});

	it("says which notes it could not read, and reads them when it can", async () => {
		await openTab();
		await breakReading("Again.md");
		await browser.executeObsidian(({ app }) => app.vault.adapter.write("Again.md", "> [!recipe] Pie\n\n[!recipe]"));
		await eventually(() => $(`${TAB} .cs-occurrences-status`).getText(), text("usage.partial", { count: "1" }));
		assert.match(await $(`${TAB} .cs-occurrences-failures`).getHTML(), /Again\.md/);
		await repairReading();
		await browser.executeObsidian(({ app }) => app.vault.adapter.write("Again.md", "[!recipe]"));
		await eventually(async () => (await readList())["Again.md"], ["1 Inline: [!recipe]"]);
		await eventually(() => readTexts(`${TAB} .cs-occurrences-status`), []);
	});

	it("opens from the menu of a callout, which counts its uses", async () => {
		await openSettings();
		await openPage(text("settings.builtInCallouts"));
		await openRowMenu("Tip");
		await eventually(
			async () => (await readMenu()).filter((item) => item.startsWith(text("usage.menu"))),
			[`${text("usage.menu")} 1`],
		);
		await press($(".menu").$(`.menu-item-title*=${text("usage.menu")}`));
		// It closes the settings, which are over the notes.
		await settingsAreClosed();
		await $(TAB).waitForDisplayed();
		await lists({ "Trip.md": [TRIP[1]!] });
	});
});
