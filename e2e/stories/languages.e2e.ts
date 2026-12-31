/**
 * e2e/stories/languages.e2e.ts — the plugin in another language: chosen in its own settings,
 * and followed from Obsidian. The language is already on the device, as after a download:
 * what a download can do wrong is in tests/localeStore.test.ts.
 */
import { $, browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { addCallouts, ownCallout } from "../support/callouts";
import { readDrawing } from "../support/drawing";
import { DATA_FILE, readConfigFile, writeConfigFile } from "../support/files";
import { closeWelcome } from "../support/firstLaunch";
import { repositoryFile, setInternet } from "../support/internet";
import { dismissNotices, noticeIsShown, noticeSays, pressInNotice } from "../support/notices";
import { closeMenu, pressMenuItem } from "../support/menu";
import { openNote, readWriting, showNote, writeAt } from "../support/notes";
import type { Point } from "../support/pointer";
import { isInPalette, runFromPalette } from "../support/palette";
import { closeSettings, inMainWindow, openSettings, pageNames, rowCalled } from "../support/settingsScreen";
import { inE2e } from "../support/stagePlugin";
import { eventually, isPhone, press, readTexts, story, text } from "../support/story";

type Words = Record<string, string>;

const NOTE = "Language.md";
const MARKDOWN = "Top\n\n## [!recipe] תוכנית\n\nA [!recipe]{pill} ועוד [!tip].\n\n> [!recipe] מרק\n> Hot\n";
const DRAWN = [
	"Top",
	"<heading recipe: תוכנית>",
	"A <inline recipe: pill> ועוד <inline tip: Tip>.",
	"<block recipe: מרק> Hot",
];

let hebrew: Words;

/** Put a language where a download leaves it, and give its words. */
async function putOnDevice(language: string): Promise<Words> {
	const file = await readFile(inE2e("..", "locales", `${language}.json`), "utf8");
	await inMainWindow(() => writeConfigFile(`plugins/callout-studio/translations/${language}.json`, file));
	return (JSON.parse(file) as { strings: Words }).strings;
}

async function openLanguages(): Promise<void> {
	const field = $(".cs-footer-tiles .cs-select-button");
	await field.scrollIntoView({ block: "center" });
	await press(field);
}

async function chooseLanguage(name: string): Promise<void> {
	await openLanguages();
	await pressMenuItem(name);
}

/** Start Obsidian again in `language`, as after choosing it in Obsidian's own settings. */
async function startObsidianIn(language: string): Promise<void> {
	await browser.execute((code) => localStorage.setItem("language", code), language);
	await browser.reloadObsidian();
}

story("Another language", () => {
	it("is chosen in the settings, and changes them at once", async () => {
		await closeWelcome();
		hebrew = await putOnDevice("he");
		await addCallouts(ownCallout("recipe", "Recipe"));
		await openNote(NOTE, MARKDOWN, "reading");
		await eventually(readDrawing, DRAWN);
		await openSettings();
		await chooseLanguage("עברית");
		await eventually(async () => (await pageNames()).includes(hebrew["settings.myCalloutTypes"]!), true);
		await $(rowCalled(hebrew["settings.fallbackCallout"]!)).waitForExist();
		assert.deepEqual(await readTexts(".notice"), []);
	});

	it("changes the names of the commands, which still work", async () => {
		await closeSettings();
		await writeAt("so‸up");
		await eventually(() => isInPalette(hebrew["cmd.calloutWrap"]!), true);
		await eventually(() => isInPalette(text("cmd.calloutWrap")), false);
		await runFromPalette(hebrew["cmd.calloutWrap"]!);
		await eventually(async () => (await readWriting()).startsWith("> [!"), true);
		await showNote(NOTE, "reading");
		await eventually(readDrawing, DRAWN);
	});

	it("changes a sidebar that is open", async () => {
		if (await isPhone()) return;
		const readPanel = (): Promise<string[]> => readTexts("[data-type=callout-studio-publish-to-web] button");
		const garden = (words: Words): string => words["web.serviceGarden"]!;
		await runFromPalette(hebrew["web.command"]!);
		await eventually(async () => (await readPanel()).join().includes(garden(hebrew)), true);
		await openSettings();
		await chooseLanguage("English");
		await inMainWindow(() =>
			eventually(async () => (await readPanel()).join().includes(text("web.serviceGarden")), true),
		);
		await chooseLanguage("עברית");
		await inMainWindow(() => eventually(async () => (await readPanel()).join().includes(garden(hebrew)), true));
		await closeSettings();
	});

	it("is still there after a restart, and goes back to English", async () => {
		await browser.reloadObsidian();
		await openSettings();
		await eventually(async () => (await pageNames()).includes(hebrew["settings.myCalloutTypes"]!), true);
		await chooseLanguage("English");
		await eventually(async () => (await pageNames()).includes(text("settings.myCalloutTypes")), true);
		assert.equal(
			(JSON.parse((await readConfigFile(DATA_FILE))!) as { settings: Words }).settings["language"],
			"auto",
		);
		await closeSettings();
	});

	it("is chosen from a list that moves with the wheel, and not under the mouse", async () => {
		if (await isPhone()) return;
		await openSettings();
		await openLanguages();
		const list = $(".menu .menu-scroll");
		const readTop = async (): Promise<number> => browser.execute((menu: HTMLElement) => menu.scrollTop, await list);
		const top = await readTop();
		const { x, y } = await list.getLocation();
		const { width, height } = await list.getSize();
		const at = (part: number): Point => ({ x: Math.round(x + width / 2), y: Math.round(y + height * part) });
		await browser
			.action("pointer")
			.move(at(0.2))
			.move({ ...at(0.8), duration: 300 })
			.perform();
		assert.equal(await readTop(), top);
		await browser
			.action("wheel")
			.scroll({ ...at(0.5), deltaY: 100, duration: 100 })
			.perform();
		await eventually(async () => (await readTop()) > top, true);
		await closeMenu();
		await closeSettings();
	});

	it("is downloaded when it is chosen, and can be tried again while that does not work", async () => {
		const file = "locales/fr.json";
		const french = JSON.parse(await repositoryFile(file)) as { strings: Words };
		await setInternet({});
		await openSettings();
		await chooseLanguage("Français");
		await noticeSays(text("locale.notDownloaded", { name: "Français" }));
		// It is still missing, so the next time the settings open they say so again.
		await closeSettings();
		await openSettings();
		await noticeIsShown(text("locale.notDownloaded", { name: "Français" }));
		await inMainWindow(async () => setInternet({ [file]: await repositoryFile(file) }));
		await pressInNotice(text("locale.notDownloaded", { name: "Français" }));
		await eventually(async () => (await pageNames()).includes(french.strings["settings.myCalloutTypes"]!), true);
		await chooseLanguage("English");
		await eventually(async () => (await pageNames()).includes(text("settings.myCalloutTypes")), true);
		await dismissNotices();
		await closeSettings();
	});

	it("follows Obsidian, from right to left too", async () => {
		await startObsidianIn("he");
		await showNote(NOTE, "live preview");
		await eventually(readDrawing, DRAWN);
		await showNote(NOTE, "reading");
		await eventually(readDrawing, DRAWN);
		await openSettings();
		await eventually(async () => (await pageNames()).includes(hebrew["settings.myCalloutTypes"]!), true);
		assert.equal(await $("body.mod-rtl").isExisting(), true);
		// Nothing sticks out of the page to a side.
		assert.equal(
			await browser.execute(() => {
				const page = document.querySelector(".mod-settings .vertical-tab-content")!;
				return page.scrollWidth <= page.clientWidth + 1;
			}),
			true,
		);
		await closeSettings();
	});

	it("speaks English where Obsidian has a language that the plugin does not", async () => {
		await startObsidianIn("sq");
		await openSettings();
		await eventually(async () => (await pageNames()).includes(text("settings.myCalloutTypes")), true);
	});
});
