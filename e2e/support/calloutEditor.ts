/**
 * e2e/support/calloutEditor.ts — the window that makes and changes a callout, used
 * with the mouse and the keyboard. Works in the window the settings are in.
 */
import { $, browser } from "@wdio/globals";
import { Key } from "webdriverio";
import type { ChainablePromiseElement } from "webdriverio";
import { chooseByTyping } from "./listField";
import { addButton } from "./settingsScreen";
import { press, readTexts, text, typeInto } from "./story";

const EDITOR = ".callout-studio-editor-modal";

/** Press the + of My callout types. */
export async function pressAddCallout(): Promise<void> {
	await press(addButton(text("settings.addNewCallout")));
	await $(EDITOR).waitForDisplayed();
}

/** Press the ✎ of the callout called `name`. */
export async function pressEditCallout(name: string): Promise<void> {
	await press($(`aria/${text("settings.editAria", { name })}`));
	await $(EDITOR).waitForDisplayed();
}

function nameField(): ChainablePromiseElement {
	return $(`${EDITOR} [placeholder="${text("editor.displayNamePlaceholder")}"]`);
}

export async function typeName(name: string): Promise<void> {
	await typeInto(nameField(), name);
}

/** The name in the open editor; what a new callout is called when it opens. */
export async function readName(): Promise<string> {
	return nameField().getValue();
}

/** Close the window without saving. */
export async function cancelCallout(): Promise<void> {
	await press($(EDITOR).$(`button=${text("editor.cancel")}`));
	await $(EDITOR).waitForExist({ reverse: true });
}

/** Open the Color list, search it for `words`, and press the row called `name`. */
export async function pickColor(words: string, name = words): Promise<void> {
	await chooseByTyping($(`${EDITOR} .cs-palette-combobox`), words, name);
}

/** Press the window's main button, and wait until it closes. */
export async function saveCallout(): Promise<void> {
	await press($(`${EDITOR} .mod-cta`));
	await $(EDITOR).waitForExist({ reverse: true });
}

/** Type `id` in the editor's field for the callout's IDs. */
export async function typeId(id: string): Promise<void> {
	// Not typeInto: Backspace in the empty field would step onto the last ID.
	await press($(`${EDITOR} .cs-tag-input-field`));
	await browser.keys([Key.Ctrl, "a"]);
	await browser.keys([...id]);
}

/** Give the callout one more ID. */
export async function addId(id: string): Promise<void> {
	await typeId(id);
	await browser.keys(Key.Enter);
}

/** Press the ✕ of one of the IDs. */
export async function removeId(id: string): Promise<void> {
	await press($(`${EDITOR} [data-tag="${id}"] .cs-tag-chip-remove`));
}

/** The IDs in the open editor. */
export async function readIds(): Promise<string[]> {
	return readTexts(`${EDITOR} .cs-tag-chip-text`);
}

/** What the IDs row says about them; "" when nothing. */
export async function readIdMessage(): Promise<string> {
	return (await readTexts(`${EDITOR} .cs-callout-ids-setting :is(.cs-tag-note > div, .setting-item-error)`))
		.filter(Boolean)
		.join("\n");
}

/** Wait until the editor is closed. After a question, the notes are written first. */
export async function editorIsClosed(): Promise<void> {
	await $(EDITOR).waitForExist({ reverse: true });
}

/** Press the window's main button, and nothing more: a question may come first. */
export async function pressSaveCallout(): Promise<void> {
	await press($(`${EDITOR} > .modal-button-container .mod-cta`));
}
