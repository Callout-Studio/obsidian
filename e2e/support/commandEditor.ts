/**
 * e2e/support/commandEditor.ts — the window that makes and changes one of the
 * user's own commands. Works in the window the settings are in.
 */
import { $ } from "@wdio/globals";
import type { ChainablePromiseElement } from "webdriverio";
import { pressMenuItem } from "./menu";
import { addButton, rowCalled } from "./settingsScreen";
import { press, readTexts, text, typeInto } from "./story";

const EDITOR = ".modal.cs-modal:has(.cs-command-editor)";

/** What is chosen in the window; what is left out stays as the window opened with it. */
export interface CommandForm {
	callout?: string;
	format?: "Block" | "Heading" | "Inline";
	level?: "H1" | "H2" | "H3" | "H4" | "H5" | "H6";
	action?: "Wrap" | "Insert";
	fold?: "None" | "Expanded" | "Collapsed";
}

const field = (row: string): ChainablePromiseElement =>
	$(EDITOR)
		.$(rowCalled(text(row)))
		.$(".cs-dropdown-field");

async function choose(row: string, option: string): Promise<void> {
	await press(field(row));
	await pressMenuItem(option);
}

/** Press the + of Your commands. */
export async function pressAddCommand(): Promise<void> {
	await press(addButton(text("commandBuilder.newCommand")));
	await $(EDITOR).waitForDisplayed();
}

/** Press the ✎ of the command called `name`. */
export async function pressEditCommand(name: string): Promise<void> {
	await press($(`aria/${text("commandBuilder.editAria", { name })}`));
	await $(EDITOR).waitForDisplayed();
}

export async function fillCommand({ callout, format, level, action, fold }: CommandForm): Promise<void> {
	if (callout !== undefined) {
		await press(field("commandBuilder.callout"));
		await typeInto($(EDITOR).$("input"), callout);
		await press($(EDITOR).$(`.//*[@role="option"][.//*[normalize-space()="${callout}"]]`));
	}
	if (format) await choose("commandBuilder.format", text(`commandBuilder.format${format}`));
	if (level) await choose("commandBuilder.headingLevel", level);
	if (action) await choose("commandBuilder.action", text(`commandBuilder.action${action}`));
	if (fold) await choose("commandBuilder.foldState", text(`commandBuilder.fold${fold}`));
}

/** The name the command will have. */
export async function readCommandName(): Promise<string> {
	return $(EDITOR)
		.$(rowCalled(text("commandBuilder.preview")))
		.$(".setting-item-value")
		.getText();
}

/** The warning under the command's name; empty when there is none. */
export async function readCommandWarning(): Promise<string> {
	return (await readTexts(`${EDITOR} .setting-item-error`)).join();
}

/** Press Save, and nothing more: it may refuse. */
export async function pressSaveCommand(): Promise<void> {
	await press($(`${EDITOR} .mod-cta`));
}

export async function saveCommand(): Promise<void> {
	await pressSaveCommand();
	await $(EDITOR).waitForExist({ reverse: true });
}

export async function cancelCommand(): Promise<void> {
	await press($(EDITOR).$(`button=${text("editor.cancel")}`));
	await $(EDITOR).waitForExist({ reverse: true });
}
