/**
 * e2e/support/iconPicker.ts — the window Pick an icon, which the callout editor opens.
 */
import { $, $$, browser } from "@wdio/globals";
import { pickFile } from "./files";
import { eventually, press, readTexts, text, typeInto } from "./story";

const PICKER = ".callout-studio-icon-picker";
const CELL = `${PICKER} .icon-picker-cell`;
const LIBRARY = `${PICKER} .icon-picker-source-dropdown .cs-dropdown-field`;

/** Press the icon in the callout editor. */
export async function openIconPicker(): Promise<void> {
	await press($(".callout-studio-editor-modal .cs-icon-tile"));
	await $(PICKER).waitForDisplayed();
}

/** Choose a library in the field over the icons. */
export async function chooseLibrary(name: string): Promise<void> {
	await press($(LIBRARY));
	await press($(`//*[@role="option"][.//*[contains(@class, "cs-source-name")][normalize-space()="${name}"]]`));
	await eventually(async () => (await $(LIBRARY).getText()).trim(), name);
}

/** The libraries that the field over the icons offers. */
export async function readLibraries(): Promise<string[]> {
	await press($(LIBRARY));
	await $$("[role=option] .cs-source-name")[0]!.waitForDisplayed();
	return readTexts("[role=option] .cs-source-name");
}

export async function searchIcons(words: string): Promise<void> {
	await typeInto($(`${PICKER} .icon-picker-toolbar input:not([type=file])`), words);
}

/** Add a picture from the computer. */
export async function uploadPicture(name: string, contents: string | Buffer): Promise<void> {
	await chooseLibrary(text("iconPicker.custom"));
	await pickFile(name, contents);
}

/** What the first icons in the grid are called. */
export async function readIcons(count = 5): Promise<string[]> {
	return browser.execute(
		(cells, length) =>
			Array.from(document.querySelectorAll(cells))
				.slice(0, length)
				.map((cell) => cell.getAttribute("aria-label") ?? ""),
		CELL,
		count,
	);
}

/**
 * Press the icon called `name`, until it is the chosen one: without the internet, a line
 * over the icons of Material can push them down at the moment of the press.
 */
export async function pressIcon(name: string): Promise<void> {
	const cell = $$(`${CELL}[aria-label="${name}"]`)[0]!;
	await browser.waitUntil(async () => {
		await press(cell);
		return (await cell.getAttribute("class"))!.includes("is-selected");
	});
}

export async function confirmIcon(): Promise<void> {
	await press($(PICKER).$(`button=${text("iconPicker.confirm")}`));
	await $(PICKER).waitForExist({ reverse: true });
}

/** What stands in the grid in place of icons. */
export const readIconMessage = (): Promise<string[]> =>
	readTexts(`${PICKER} .icon-picker-empty, ${PICKER} .icon-picker-notice-title`);
