/**
 * e2e/support/listField.ts — the plugin's two kinds of field: one that opens a list with
 * a search in it, as for a callout and for a colour, and one that opens Obsidian's menu.
 */
import type { ChainablePromiseElement } from "webdriverio";
import { pressMenuItem } from "./menu";
import { press, typeInto } from "./story";

/** Open the field in `host`, search its list for `words`, and press the choice called `name`. */
export async function chooseByTyping(host: ChainablePromiseElement, words: string, name = words): Promise<void> {
	await press(host.$(".cs-dropdown-field"));
	await typeInto(host.$("input"), words);
	const quote = name.includes('"') ? "'" : '"';
	await press(host.$(`.//*[@role="option"][descendant-or-self::*[normalize-space()=${quote}${name}${quote}]]`));
}

/** Open the field in `host` that has no search, and press the choice called `name` in its menu. */
export async function chooseFromField(host: ChainablePromiseElement, name: string): Promise<void> {
	await press(host.$(".dropdown"));
	await pressMenuItem(name);
}
