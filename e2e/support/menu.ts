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

export async function closeMenu(): Promise<void> {
	await browser.keys(Key.Escape);
	await menu().waitForExist({ reverse: true });
}
