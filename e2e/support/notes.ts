/**
 * e2e/support/notes.ts — a note open in Obsidian: what is written in it, and what
 * its callouts look like on screen. Works in Obsidian's main window.
 */
import { browser } from "@wdio/globals";
import { obsidianPage } from "wdio-obsidian-service";

export type NoteView = "reading" | "live preview";

/** Write `markdown` to the note at `path`, and open it. */
export async function openNote(path: string, markdown: string, view: NoteView): Promise<void> {
	await obsidianPage.write(path, markdown);
	await showNote(path, view);
}

/** Show the note at `path` in the open tab, as `view`. */
export async function showNote(path: string, view: NoteView): Promise<void> {
	await browser.executeObsidian(
		async ({ app, obsidian }, notePath, mode) => {
			const file = app.vault.getAbstractFileByPath(notePath);
			if (!(file instanceof obsidian.TFile)) throw new Error(`There is no note ${notePath}`);
			await app.workspace.getLeaf(false).openFile(file, { state: { mode, source: false } });
		},
		path,
		view === "reading" ? "preview" : "source",
	);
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
				return {
					title: callout.querySelector(".callout-title-inner")?.textContent ?? "",
					accent: hex(getComputedStyle(callout.querySelector(".callout-title")!).color),
					icon: drawing.match(/lucide-[\w-]+/)?.[0] ?? icon?.textContent ?? "",
				};
			});
	}, id);
}
