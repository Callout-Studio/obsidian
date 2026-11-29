/**
 * editor/contextmenu/readingSections.ts — where a reading-view element came
 * from in the source, through public API.
 *
 * A MarkdownView's preview has no `getSectionInfo` of its own: the method the
 * resolver once called there does not exist (Obsidian 1.15 keeps it on the
 * preview's internal renderer). What is public is the context each markdown
 * post-processor is handed with a section's element, and *its*
 * `getSectionInfo`. So a post-processor that only remembers the pairing lets
 * the menu ask later, at click time — which is also when the API says to ask,
 * since section positions move as the note is edited.
 *
 * The pairing lives in a WeakMap keyed by the element: it costs nothing to
 * keep and goes with the element when Obsidian drops the section.
 */
import type { MarkdownPostProcessorContext, MarkdownSectionInformation } from "obsidian";

const contexts = new WeakMap<Element, MarkdownPostProcessorContext>();

/** The markdown post-processor that records each rendered section. */
export function rememberReadingSection(el: HTMLElement, ctx: MarkdownPostProcessorContext): void {
	contexts.set(el, ctx);
}

export interface ReadingSection {
	/** The section's own element, the one its post-processor was given. */
	el: HTMLElement;
	/**
	 * Its position now. Note that `text` is the WHOLE note's source, with
	 * `lineStart`/`lineEnd` indexing into it — not the section's own text.
	 */
	info: MarkdownSectionInformation;
	/** The note the section was rendered from: an embed's, inside an embed. */
	sourcePath: string;
}

/**
 * The innermost recorded section around `el`, searching no further out than
 * `within`. The first one found answers even with `null`: the next one out
 * would be the note *around* an embed, which is the wrong note.
 */
export function findReadingSection(el: HTMLElement, within: HTMLElement): ReadingSection | null {
	for (let current: HTMLElement | null = el; current && within.contains(current); current = current.parentElement) {
		const ctx = contexts.get(current);
		if (!ctx) continue;
		const info = ctx.getSectionInfo(current);
		return info ? { el: current, info, sourcePath: ctx.sourcePath } : null;
	}
	return null;
}

/** The section's own source lines. */
export function sectionText(info: MarkdownSectionInformation): string {
	return info.text
		.split("\n")
		.slice(info.lineStart, info.lineEnd + 1)
		.join("\n");
}
