/**
 * e2e/support/menu.ts — Obsidian's own pop-up menu, whoever opened it.
 */
import { $, browser } from "@wdio/globals";
import { Key } from "webdriverio";
import type { ChainablePromiseElement } from "webdriverio";
import { press, readTexts } from "./story";

const menu = (): ChainablePromiseElement => $(".menu");

/** Open the menu of `target` with the right button. */
export async function rightClick(target: ChainablePromiseElement): Promise<void> {
	await target.waitForStable();
	await target.click({ button: "right" });
	await menu().waitForDisplayed();
}

/** What the open menu offers, from top to bottom. */
export async function readMenu(): Promise<string[]> {
	const items = await readTexts(".menu .menu-item-title");
	return items.map((item) => item.replace(/\s+/g, " "));
}

export async function pressMenuItem(name: string): Promise<void> {
	await press(menu().$(`.menu-item-title=${name}`));
}

/**
 * Wait until the open menu can be closed. Obsidian draws it, and starts to listen to the keys and to
 * presses beside it in a `setTimeout` after that. A timer that starts now ends after that one.
 */
export async function menuListens(): Promise<void> {
	await browser.executeObsidian(({ obsidian }) => new Promise<void>((done) => obsidian.debounce(done, 0)()));
}

export async function closeMenu(): Promise<void> {
	await menuListens();
	await browser.keys(Key.Escape);
	await menu().waitForExist({ reverse: true });
}
