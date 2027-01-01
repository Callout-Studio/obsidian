/**
 * e2e/support/notes.ts — a note open in Obsidian: what is written in it, and what
 * its callouts look like on screen. Works in Obsidian's main window.
 */
import { $, browser } from "@wdio/globals";
import type { ChainablePromiseElement } from "webdriverio";
import { Key } from "webdriverio";
import { obsidianPage } from "wdio-obsidian-service";

export type NoteView = "reading" | "live preview";
/** How the open tab can show a note. */
export type NoteMode = NoteView | "source";

/** Write `markdown` to the note at `path`, and open it. */
export async function openNote(path: string, markdown: string, mode: NoteMode): Promise<void> {
	await obsidianPage.write(path, markdown);
	await showNote(path, mode);
}

/** The view that is on screen. Obsidian keeps the other one in the page, hidden. */
let view = "";

/** The element that matches `selector` in the note on screen. */
export function inNote(selector: string): ChainablePromiseElement {
	return $(`.workspace-leaf.mod-active ${view}`).$(selector);
}

/** Show the note at `path` in the open tab, as `mode`. A phone's drawer goes away first. */
export async function showNote(path: string, mode: NoteMode): Promise<void> {
	await closeDrawer();
	view = mode === "reading" ? ".markdown-reading-view" : ".markdown-source-view";
	await browser.executeObsidian(
		async ({ app, obsidian }, notePath, shown) => {
			const file = app.vault.getAbstractFileByPath(notePath);
			if (!(file instanceof obsidian.TFile)) throw new Error(`There is no note ${notePath}`);
			await app.workspace.getLeaf(false).openFile(file, {
				state: { mode: shown === "reading" ? "preview" : "source", source: shown === "source" },
			});
		},
		path,
		mode,
	);
}

/** The path of the note in the open tab. */
export const readOpenNote = (): Promise<string | undefined> =>
	browser.executeObsidian(({ app }) => app.workspace.getActiveFile()?.path);

/** Slide a phone's right drawer away from the note. There is nothing to do on a computer. */
export async function closeDrawer(): Promise<void> {
	await browser.executeObsidian(({ app, obsidian }) => {
		if (obsidian.Platform.isPhone) app.workspace.rightSplit.collapse();
	});
	await $(".workspace-drawer.mod-right").waitForDisplayed({ reverse: true });
}

/** Put the keyboard in the open note, where its cursor is. */
export async function focusNote(): Promise<void> {
	await browser.executeObsidian(({ app }) => app.workspace.activeEditor?.editor?.focus());
}

/** Where the cursor is, in a text that says so. */
const CURSOR = "‸";
let notesWritten = 0;

/** Open a note with the keyboard in it. The cursor is at the `‸` of `markdown`, and a second one ends a selection. */
export async function writeAt(markdown: string): Promise<void> {
	const [before = "", ...rest] = markdown.split(CURSOR);
	// A new note each time: Obsidian saves what is typed a little later, and would merge
	// it into the next text of the same note.
	await openNote(`Writing ${++notesWritten}.md`, before + rest.join(""), "live preview");
	await browser.executeObsidian(
		({ app }, from, length) => {
			const editor = app.workspace.activeEditor!.editor!;
			editor.setSelection(editor.offsetToPos(from), editor.offsetToPos(from + length));
			editor.focus();
		},
		before.length,
		rest.length === 2 ? rest[0]!.length : 0,
	);
}

/** The text of the open note, with a `‸` where the cursor is, or around what is selected. */
export async function readWriting(): Promise<string> {
	return browser.executeObsidian(({ app }, cursor) => {
		const editor = app.workspace.activeEditor?.editor;
		if (!editor) return "";
		const [from, to] = [editor.getCursor("from"), editor.getCursor("to")].map((end) => editor.posToOffset(end));
		const text = editor.getValue();
		const selected = from === to ? "" : text.slice(from, to) + cursor;
		return text.slice(0, from) + cursor + selected + text.slice(to);
	}, CURSOR);
}

/** The text of the open note, also what is not saved yet. */
export async function readSource(): Promise<string> {
	return browser.executeObsidian(({ app }) => app.workspace.activeEditor?.editor?.getValue() ?? "");
}

/** Take back the last change to the open note, with the keyboard. */
export async function undo(): Promise<void> {
	await focusNote();
	await browser.keys([Key.Ctrl, "z"]);
}

/** How a callout is drawn. */
export interface CalloutLook {
	title: string;
	/** The colour of its title, as `#rrggbb`. */
	accent: string;
	/** What its icon is: the emoji, or the name Obsidian's icon carries in its class. */
	icon: string;
}

/** The look of the note's callouts written `[!id]`, in the order they stand in. */
export async function readCallouts(id: string): Promise<CalloutLook[]> {
	return browser.execute((calloutId) => {
		const hex = (color: string): string =>
			`#${(color.match(/\d+/g) ?? [])
				.slice(0, 3)
				.map((part) => Number(part).toString(16).padStart(2, "0"))
				.join("")}`;
		return Array.from(document.querySelectorAll<HTMLElement>(`.callout[data-callout="${calloutId}"]`))
			.filter((callout) => callout.offsetParent !== null)
			.map((callout) => {
				const icon = callout.querySelector(".callout-icon");
				const drawing = icon?.querySelector("svg")?.getAttribute("class") ?? "";
				// An emoji is drawn over the icon that Obsidian put there. Obsidian itself writes
				// a space with no width there.
				const over = icon ? getComputedStyle(icon, "::after").content : "";
				const emoji = /^"([^\u200b]+)"$/.exec(over)?.[1];
				return {
					title: callout.querySelector(".callout-title-inner")?.textContent ?? "",
					accent: hex(getComputedStyle(callout.querySelector(".callout-title")!).color),
					icon: emoji ?? drawing.match(/lucide-[\w-]+/)?.[0] ?? "",
				};
			});
	}, id);
}

/** Obsidian's own Fold heading, in its Editor settings. */
export async function setFoldHeading(on: boolean): Promise<void> {
	await browser.executeObsidian(({ app, plugins }, value) => {
		(app.vault as unknown as { setConfig(key: string, value: unknown): void }).setConfig("foldHeading", value);
		plugins.calloutStudio.refreshCallouts();
	}, on);
}
