/**
 * e2e/support/palette.ts — Obsidian's Command palette.
 */
import { $, browser } from "@wdio/globals";
import { Key } from "webdriverio";
import { readTexts, settled } from "./story";

const PROMPT = ".prompt";

async function openPalette(words: string): Promise<void> {
	await browser.executeObsidianCommand("command-palette:open");
	await $(`${PROMPT} input`).waitForDisplayed();
	await browser.keys([...words]);
}

/** A command's name as the plugin gave it: without the plugin's own in front, and the hotkey under it. */
const withoutPlugin = (item: string): string => item.replace(/^Callout Studio:?\s*/, "").split("\n")[0]!;

/** The commands the palette finds for `words`, without the name of the plugin in front. */
export async function readPalette(words: string): Promise<string[]> {
	await openPalette(words);
	const names = await settled(() => readTexts(`${PROMPT} .suggestion-item`));
	await browser.keys(Key.Escape);
	await $(PROMPT).waitForExist({ reverse: true });
	return names.map(withoutPlugin);
}

/** Run one of the plugin's commands from the palette, as a user does. */
export async function runFromPalette(name: string): Promise<void> {
	await openPalette(`Callout Studio: ${name}`);
	await $(PROMPT).$(`.suggestion-item*=${name}`).waitForDisplayed();
	await browser.keys(Key.Enter);
	await $(PROMPT).waitForExist({ reverse: true });
}

/** Whether the palette has one of the plugin's commands with exactly this name. */
export async function isInPalette(name: string): Promise<boolean> {
	await openPalette(`Callout Studio: ${name}`);
	const found = async (): Promise<boolean> =>
		(await readTexts(`${PROMPT} .suggestion-item`)).map(withoutPlugin).includes(name);
	// Either it comes up, or the palette says that it found nothing.
	await browser.waitUntil(async () => (await found()) || (await $(`${PROMPT} .suggestion-empty`).isExisting()));
	const isThere = await found();
	await browser.keys(Key.Escape);
	await $(PROMPT).waitForExist({ reverse: true });
	return isThere;
}
