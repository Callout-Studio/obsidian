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

/** The commands the palette finds for `words`, without the name of the plugin in front. */
export async function readPalette(words: string): Promise<string[]> {
	await openPalette(words);
	const names = await settled(() => readTexts(`${PROMPT} .suggestion-item`));
	await browser.keys(Key.Escape);
	await $(PROMPT).waitForExist({ reverse: true });
	return names.map((name) => name.replace(/^Callout Studio:?\s*/, "").split("\n")[0]!);
}

/** Run one of the plugin's commands from the palette, as a user does. */
export async function runFromPalette(name: string): Promise<void> {
	await openPalette(`Callout Studio: ${name}`);
	await $(PROMPT).$(`.suggestion-item*=${name}`).waitForDisplayed();
	await browser.keys(Key.Enter);
	await $(PROMPT).waitForExist({ reverse: true });
}
