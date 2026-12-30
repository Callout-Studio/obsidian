/**
 * e2e/support/calloutEditor.ts — the window that makes and changes a callout, used
 * with the mouse and the keyboard. Works in the window the settings are in.
 */
import { $ } from "@wdio/globals";
import type { ChainablePromiseElement } from "webdriverio";
import { addButton } from "./settingsScreen";
import { press, text, typeInto } from "./story";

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

/** Open the Color list, search it for `color`, and press it. */
export async function pickColor(color: string): Promise<void> {
	const row = $(`${EDITOR} .cs-palette-combobox`);
	await press(row.$(".cs-dropdown-field"));
	await typeInto(row.$("input"), color);
	await press(row.$(`.//*[@role="option"][normalize-space()="${color}"]`));
}

/** Press the window's main button, and wait until it closes. */
export async function saveCallout(): Promise<void> {
	await press($(`${EDITOR} .mod-cta`));
	await $(EDITOR).waitForExist({ reverse: true });
}
