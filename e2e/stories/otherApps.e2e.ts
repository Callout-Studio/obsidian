/**
 * e2e/stories/otherApps.e2e.ts — a note whose callouts show in an app that is not
 * Obsidian: the copy of the note, and the CSS file that the other app draws it with.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { addCallouts, ownCallout } from "../support/callouts";
import { readOfferedFile, type SavedFile } from "../support/files";
import { closeWelcome } from "../support/firstLaunch";
import { pressMenuItem, readMenu } from "../support/menu";
import { openNote, readSource, writeAt } from "../support/notes";
import { noticeSays } from "../support/notices";
import { runFromPalette } from "../support/palette";
import { closeSettings, openPage, openSettings, pressRowButton, pressSwitch } from "../support/settingsScreen";
import { isOlderThan, isPhone, press, settled, story, text } from "../support/story";

const SAVE_COPY = text("cmd.saveNoteCopy");
const CSS = text("export.formatOtherApps");
const NEEDS_CSS = text("notice.noteCopyNeedsCss", { export: text("settings.exportTitle"), format: CSS });

/** The same in light and dark: which of the two another app shows depends on the computer. */
const RECIPE = { ...ownCallout("recipe", "Recipe", ["food"]), colorDark: "#336699" };
const ITS_COLOR = "rgb(51, 102, 153)";

const NOTE = "# About [!mystery]\n\n## [!food] Soup\n\nSee [!recipe] and `[!recipe]`, or [!recipe|end-icon].\n";
/** What the copy has after the note. */
const LINES = [
	'[!mystery]: #callout:mystery+inline "mystery"',
	'[!food]: #callout:recipe+heading "Food"',
	'[!recipe]: #callout:recipe+inline "Recipe"',
	'[!recipe|end-icon]: #callout:recipe+inline+end-icon "Recipe"',
];

let copy: SavedFile;

/**
 * Open the menu of the note on screen, with the ⋮ over it. The menu is Obsidian's own: on a
 * Mac the system draws it, where WebDriver cannot see it, unless **Native menus** is off.
 */
async function openNoteMenu(): Promise<void> {
	await browser.executeObsidian(({ app }) =>
		(app.vault as unknown as { setConfig(key: string, value: unknown): void }).setConfig("nativeMenus", false),
	);
	await press($('.workspace-leaf.mod-active .view-action[aria-label="More options"]'));
}

story("A note for other apps", () => {
	it("saves a copy from the Command palette, and leaves the note as it is", async () => {
		await closeWelcome();
		await addCallouts(RECIPE);
		await openNote("Soup.md", NOTE, "source");
		copy = await readOfferedFile(() => runFromPalette(SAVE_COPY));
		assert.deepEqual(copy, { name: "Soup (copy).md", contents: `${NOTE}\n${LINES.join("\n")}\n` });
		await noticeSays(NEEDS_CSS);
		assert.equal(await readSource(), NOTE);
	});

	it("saves a copy from the menu of the note, with what was typed a moment ago", async () => {
		await writeAt("‸ [!recipe]");
		await browser.keys([..."Cook"]);
		const { contents } = await readOfferedFile(async () => {
			await openNoteMenu();
			await pressMenuItem(SAVE_COPY);
		});
		assert.equal(contents, `Cook [!recipe]\n\n${LINES[2]}\n`);
		await noticeSays(NEEDS_CSS);
	});

	it("saves nothing of a note without callouts, and says why", async () => {
		await openNote("Plain.md", "Only `[!recipe]` in code.", "source");
		await runFromPalette(SAVE_COPY);
		await noticeSays(text("notice.noteCopyNoCallouts"));
	});

	it("saves the CSS that draws the copy in another app", async () => {
		await openSettings();
		const css = await readOfferedFile(async () => {
			await pressRowButton(text("settings.exportTitle"));
			await pressRowButton(CSS);
		});
		await closeSettings();
		assert.equal(css.name, "callout-studio-other-apps.css");
		assert.deepEqual(await readColorsElsewhere(css.contents), ["rgb(0, 0, 0)", ITS_COLOR, ITS_COLOR]);
		// Nobody chose these two, so the box is as this Obsidian draws it.
		assert.deepEqual(
			await readBoxElsewhere(css.contents),
			isOlderThan("1.16.0")
				? { corners: "4px", aligned: false, line: "0px" }
				: { corners: "8px", aligned: true, line: (await hasThinLines()) ? "0.5px" : "1px" },
		);
	});

	it("goes out of the menu when its command is switched off", async () => {
		await openSettings();
		await openPage(text("commandBuilder.title"));
		await pressSwitch(SAVE_COPY);
		await closeSettings();
		await openNoteMenu();
		assert.equal((await settled(readMenu)).includes(SAVE_COPY), false);
	});
});

/**
 * The colours of the saved copy, in a page that has the CSS file and nothing of Obsidian or the
 * plugin: a heading with a callout in it, a heading callout, and an inline callout. Obsidian's own
 * reader of Markdown stands in for the other app. It makes the same links as any other reader.
 */
async function readColorsElsewhere(css: string): Promise<string[]> {
	return browser.executeObsidian(
		async ({ app, obsidian, plugins }, markdown, sheet) => {
			const note = document.createElement("div");
			await obsidian.MarkdownRenderer.render(app, markdown, note, "", plugins.calloutStudio);
			const page = document.body.appendChild(document.createElement("iframe"));
			const { head, body } = page.contentDocument!;
			head.appendChild(document.createElement("style")).textContent = sheet;
			body.append(note);
			const colors = ["h1", "h2", "p > a"].map((part) => getComputedStyle(body.querySelector(part)!).color);
			page.remove();
			return colors;
		},
		copy.contents,
		css,
	);
}

/** Whether Obsidian draws its lines half as thick here: on a phone with a sharp screen. */
const hasThinLines = async (): Promise<boolean> =>
	(await isPhone()) && (await browser.execute(() => matchMedia("(min-resolution: 2dppx)").matches));

/**
 * The corners of a block callout in such a page, the line around it, and whether its text starts
 * under its title.
 * Written as HTML, because Obsidian's reader makes a callout of the quote and other readers do not.
 */
async function readBoxElsewhere(css: string): Promise<Record<string, string | boolean>> {
	return browser.execute((sheet) => {
		const page = document.body.appendChild(document.createElement("iframe"));
		const { head, body } = page.contentDocument!;
		head.appendChild(document.createElement("style")).textContent = sheet;
		body.innerHTML =
			'<blockquote><p><a href="#callout:tip+block" title="Tip">!tip</a> <b>Title</b></p><p><i>Text</i></p></blockquote>';
		const start = (part: string) => body.querySelector(part)!.getBoundingClientRect().left;
		const { borderRadius, borderTopWidth } = getComputedStyle(body.querySelector("blockquote")!);
		const box = {
			corners: borderRadius,
			line: borderTopWidth,
			aligned: Math.abs(start("b") - start("i")) < 6,
		};
		page.remove();
		return box;
	}, css);
}
