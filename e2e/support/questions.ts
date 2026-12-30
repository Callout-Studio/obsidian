/**
 * e2e/support/questions.ts — the windows that ask before something is done: a plain
 * question, and Update your notes?, which opens when a change to a callout reaches
 * what is written in the notes.
 */
import { $, $$, browser } from "@wdio/globals";
import { press, readTexts, text } from "./story";

/** The last one, as the window of the settings holds the windows that open over it. */
const WINDOW = `(//*[contains(concat(@class, " "), "modal ")][.//*[contains(@class, "modal-title")][normalize-space()="${text("noteChanges.title")}"]])[last()]`;

const countWindows = async (): Promise<number> => (await $$(".modal")).length;

/** Tick the box called `name` in the question. */
export async function tickQuestion(name: string): Promise<void> {
	await press($(`.modal-button-container`).$(`label*=${name}`));
}

/** Answer the question on top with its button called `answer`. */
export async function answerQuestion(answer: string): Promise<void> {
	// In one path: the window before may still be on its way out, and would be remembered.
	const button = $(`((//*[contains(concat(@class, " "), "modal ")])[last()]//button)[normalize-space()="${answer}"]`);
	await button.waitForDisplayed();
	const open = await countWindows();
	await press(button);
	await browser.waitUntil(async () => (await countWindows()) < open, { timeoutMsg: "the question stays open" });
}

/** What the window says would change, and how far it reaches. */
export async function readNoteQuestion(): Promise<string[]> {
	await $(WINDOW).waitForDisplayed();
	return readTexts(".cs-note-change-line, .cs-note-change-list > li");
}

/** Choose one of the two answers, and press the main button; Cancel leaves without an answer. */
export async function answerNoteQuestion(answer: "leave" | "change" | "cancel"): Promise<void> {
	const window = $(WINDOW);
	if (answer === "cancel") {
		await press(window.$(`button=${text("editor.cancel")}`));
	} else {
		await press(window.$$(".cs-option-box")[answer === "leave" ? 0 : 1]!);
		await press(window.$(".mod-cta"));
	}
	await window.waitForExist({ reverse: true });
}
