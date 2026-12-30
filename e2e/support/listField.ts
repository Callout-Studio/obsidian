/**
 * e2e/support/listField.ts — a field that opens a list with a search in it, as the
 * plugin's fields for a callout and for a colour do.
 */
import type { ChainablePromiseElement } from "webdriverio";
import { press, typeInto } from "./story";

/** Open the field in `host`, search its list for `words`, and press the choice called `name`. */
export async function chooseByTyping(host: ChainablePromiseElement, words: string, name = words): Promise<void> {
	await press(host.$(".cs-dropdown-field"));
	await typeInto(host.$("input"), words);
	await press(host.$(`.//*[@role="option"][descendant-or-self::*[normalize-space()="${name}"]]`));
}
