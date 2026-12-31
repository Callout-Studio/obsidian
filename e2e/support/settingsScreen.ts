/**
 * e2e/support/settingsScreen.ts — the plugin's settings, as a user sees and
 * presses them.
 *
 * On a computer Obsidian draws the settings in a window of their own, and on a
 * phone over the notes. {@link openSettings} moves the test to wherever they
 * are, and everything else here works there. Code inside Obsidian
 * (`browser.executeObsidian`) needs the main window, so it goes through
 * {@link inMainWindow}.
 */
import { $, browser } from "@wdio/globals";
import type { PluginSettingTab } from "obsidian";
import { Key } from "webdriverio";
import type { ChainablePromiseElement } from "webdriverio";
import { obsidianPage } from "wdio-obsidian-service";
import { pressMenuItem, rightClick } from "./menu";
import { eventually, press, text, typeInto } from "./story";

const PLUGIN_ID = "callout-studio";
/** What {@link readPageTitle} calls the page the settings open on, which has no title of its own. */
export const MAIN_PAGE = "the main page";
/** The page's ←: in the page on a computer, in the settings' own title bar on a phone. */
const BACK = "body:not(.is-phone) .setting-page-back-button, .is-phone .modal-setting-back-button";

/** What the first list of the open page shows. */
export interface ListView {
	/** The names of the rows on screen. */
	shown: string[];
	/** The names of the rows a search has hidden. */
	hidden: string[];
	/** The grey line, when the list says it has nothing to show; null when it does not. */
	message: string | null;
	/** Whether the brush mascot is drawn beside that line. */
	mascot: boolean;
	/** What is typed in the list's search field; null when it has none. */
	query: string | null;
}

/** Open the settings on the plugin's main page. */
export async function openSettings(): Promise<void> {
	await browser.executeObsidian(({ app }, id) => {
		app.setting.open();
		app.setting.openTabById(id);
	}, PLUGIN_ID);
	await showOpenedSettings();
}

/** Go on in the settings that something else has opened. */
export async function showOpenedSettings(): Promise<void> {
	await browser.waitUntil(switchToSettings, { timeoutMsg: "the settings did not open" });
}

/** Move to the window that shows the settings; false while none does. */
async function switchToSettings(): Promise<boolean> {
	for (const handle of await browser.getWindowHandles()) {
		await browser.switchToWindow(handle);
		if (await $(".mod-settings .vertical-tab-content-container").isDisplayed()) return true;
	}
	return false;
}

/** Run `act` in Obsidian's main window, and come back to the settings. */
export async function inMainWindow<T>(act: () => Promise<T>): Promise<T> {
	const settings = await browser.getWindowHandle();
	await browser.switchToWindow(await obsidianPage.getMainWindowHandle());
	try {
		return await act();
	} finally {
		await browser.switchToWindow(settings);
	}
}

/** The names of the rows of the main page that open a page, as the plugin describes them to Obsidian. */
export async function pageNames(): Promise<string[]> {
	return inMainWindow(() =>
		browser.executeObsidian(({ app }) => {
			const { activeTab } = app.setting as unknown as { activeTab: PluginSettingTab };
			return activeTab
				.getSettingDefinitions()
				.flatMap((box) => ("items" in box ? (box.items ?? []) : []))
				.filter((row) => "type" in row && row.type === "page")
				.filter((row) => (typeof row.visible === "function" ? row.visible() : row.visible !== false))
				.map((row) => row.name ?? "");
		}),
	);
}

/** Where the row called `name` is. */
export function rowCalled(name: string): string {
	return `.//*[contains(@class, "setting-item-name")][normalize-space()="${name}"]/ancestor::*[contains(concat(@class, " "), "setting-item ")][1]`;
}

/** The text of everything that matches `selector` in the row called `name`. */
export async function readInRow(name: string, selector: string): Promise<string[]> {
	return browser.execute(
		(path, css) => {
			const found = document.evaluate(path, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE);
			const row = found.singleNodeValue as HTMLElement | null;
			return Array.from(row?.querySelectorAll<HTMLElement>(css) ?? []).map((el) => el.innerText.trim());
		},
		rowCalled(name),
		selector,
	);
}

/** The box of rows under the heading `name`, on the page that is open. */
export function box(name: string): ChainablePromiseElement {
	const heading = `*[contains(@class, "setting-item-heading")]//*[normalize-space()="${name}"]`;
	return $(`//*[contains(concat(@class, " "), "setting-group ")][./${heading}]`);
}

/** The names of the rows in the box under the heading `name`; none while it is hidden. */
export async function readBox(name: string): Promise<string[]> {
	if (!(await box(name).isDisplayed())) return [];
	return box(name)
		.$$(".setting-items .setting-item:not(.mod-add-item) .setting-item-name")
		.map((row) => row.getText());
}

/** Press the button of the row called `name`, in the window on top when several have one. */
export async function pressRowButton(name: string): Promise<void> {
	const row = `//*[contains(@class, "setting-item-name")][starts-with(normalize-space(), "${name}")]/ancestor::*[contains(concat(@class, " "), "setting-item ")][1]`;
	await press($(`(${row}//button)[last()]`));
}

/** Press the button called `button` on the row called `row`, in the box under the heading `name`. */
export async function pressInBox(name: string, row: string, button: string): Promise<void> {
	await press(box(name).$(rowCalled(row)).$(`aria/${button}`));
}

/** Press ↺ beside the heading `name`, which puts its whole box back as it was. */
export async function pressBoxReset(name: string): Promise<void> {
	await press(box(name).$(`aria/${text("settings.resetAction")}: ${name}`));
}

/**
 * The ↺ that can be seen, by their labels. The others keep their room, and are out of sight.
 * (The browser of the oldest Obsidian calls those displayed too, so this does not ask WebDriver.)
 */
export async function readResets(): Promise<string[]> {
	return browser.execute((reset) => {
		const buttons = Array.from(document.querySelectorAll<HTMLElement>(`[aria-label^="${reset}"]`));
		return buttons
			.filter((button) => button.offsetParent !== null && getComputedStyle(button).visibility === "visible")
			.map((button) => button.getAttribute("aria-label")!);
	}, text("settings.resetAction"));
}

/** Flip the switch at the end of the row called `name`. */
export async function pressSwitch(name: string): Promise<void> {
	await press($(rowCalled(name)).$(".checkbox-container"));
}

/** Move the slider of a row to its end, with the keyboard. */
export async function slideToEnd(row: ChainablePromiseElement): Promise<void> {
	const slider = row.$("input[type=range]");
	await slider.scrollIntoView({ block: "center" });
	await browser.execute((range: HTMLElement) => range.focus(), await slider);
	await browser.keys(Key.End);
}

/** Press the row called `name` on the main page, and wait for its page. */
export async function openPage(name: string): Promise<void> {
	await press($(rowCalled(name)));
	await eventually(readPageTitle, name);
}

/** Press the page's ←, and wait for the main page. */
export async function leavePage(): Promise<void> {
	await press($(BACK));
	await eventually(readPageTitle, MAIN_PAGE);
}

/** What the main page says at the end of the row called `name`: a count, or that there is none. */
export async function readRowValue(name: string): Promise<string> {
	return $(".vertical-tab-content.cs-settings-tab")
		.$(`${rowCalled(name)}//*[contains(@class, "setting-item-value")]`)
		.getText();
}

/** Type `words` in Obsidian's own search over all the settings. */
export async function searchAllSettings(words: string): Promise<void> {
	const overThePages = $(".is-phone .modal-setting-back-button");
	if (await overThePages.isDisplayed()) await press(overThePages);
	await typeInto($(".setting-search-container input"), words);
}

/** Press the result called `name` of {@link searchAllSettings}. */
export async function pressSettingsResult(name: string): Promise<void> {
	await press($(`.setting-search-result-item=${name}`));
}

/** Close the settings, and go back to the notes. */
export async function closeSettings(): Promise<void> {
	await browser.switchToWindow(await obsidianPage.getMainWindowHandle());
	await browser.executeObsidian(({ app }) => (app.setting as unknown as { close(): void }).close());
	await $(".modal.mod-settings").waitForExist({ reverse: true });
}

/** Wait until the plugin has closed the settings by itself, and go back to the notes. */
export async function settingsAreClosed(): Promise<void> {
	await eventually(async () => (await browser.getWindowHandles()).length, 1);
	await browser.switchToWindow((await browser.getWindowHandles())[0]!);
	await $(".modal.mod-settings").waitForExist({ reverse: true });
}

/** A list's + with the tooltip `name`: a button over the list on a computer, its last row on a phone. */
export function addButton(name: string): ChainablePromiseElement {
	return $(`//*[@aria-label="${name}"] | //*[contains(@class, "mod-add-item")][normalize-space()="${name}"]`);
}

/** How many icons each callout row of the open page has. */
export async function readRowIcons(): Promise<number[]> {
	return browser.execute(() =>
		Array.from(document.querySelectorAll(".setting-page .cs-callout-row")).map(
			(row) => row.querySelectorAll(".callout-studio-row-icon").length,
		),
	);
}

/** Open the menu of the callout row called `name` with a right-click; with ⋮ on a phone, which has no right button. */
export async function openRowMenu(name: string): Promise<void> {
	if (await $("body.is-phone").isExisting()) await pressRowMenuButton(name);
	else await rightClick($(".setting-page").$(`.cs-row-name=${name}`));
	await $(".menu").waitForDisplayed();
}

async function pressRowMenuButton(name: string): Promise<void> {
	await press($(`aria/${text("settings.moreRowActionsAria", { name })}`));
}

/** Press ⋮ on the row called `name`, and `item` in its menu. */
export async function chooseFromRowMenu(name: string, item: string): Promise<void> {
	await pressRowMenuButton(name);
	await pressMenuItem(item);
}

/**
 * The title of the page on screen; {@link MAIN_PAGE} on the main one. While one
 * page slides over the other both are there, and the answer is neither.
 */
export async function readPageTitle(): Promise<string> {
	return browser.execute((mainPage) => {
		const pages = Array.from(document.querySelectorAll<HTMLElement>(".vertical-tab-content"));
		const titles = pages
			.filter((page) => page.offsetParent !== null)
			.map((page) => page.querySelector(".setting-page-title")?.textContent ?? mainPage);
		return titles.length === 1 ? titles[0]! : `${titles.length} pages: ${titles.join(", ")}`;
	}, MAIN_PAGE);
}

/** Type `query` in the list's search field, in place of what is there. */
export async function searchFor(query: string): Promise<void> {
	await typeInto($(".setting-page .setting-group-search input"), query);
}

/** Press the search field's ✕. */
export async function pressSearchClear(): Promise<void> {
	await press($(".setting-page .search-input-clear-button"));
}

/** Read the first list of the open page. */
export async function readList(): Promise<ListView> {
	return browser.execute(() => {
		const box = document.querySelector<HTMLElement>(".setting-page .setting-group")!;
		const onScreen = (el: Element | null | undefined): boolean => !!el && (el as HTMLElement).offsetParent !== null;
		const nameOf = (row: Element): string => row.querySelector(".cs-row-name")?.textContent ?? "";
		const rows = Array.from(box.querySelectorAll(".cs-callout-row"));
		const grey = Array.from(box.querySelectorAll(".mod-empty-state")).find(onScreen);
		return {
			shown: rows.filter(onScreen).map(nameOf),
			hidden: rows.filter((row) => !onScreen(row)).map(nameOf),
			message: grey?.textContent?.trim() ?? null,
			mascot: onScreen(grey?.querySelector("svg")?.parentElement),
			query: box.querySelector<HTMLInputElement>(".setting-group-search input")?.value ?? null,
		};
	});
}
