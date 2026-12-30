/**
 * usage/editorOccurrenceSources.ts — the notes whose text is newer in an editor
 * than in the vault.
 *
 * Only an editor that was typed in counts. The others show what is saved, and for a
 * moment not even that: when a tab goes to another note, its view names the new note
 * while its editor still holds the text of the one before.
 */
import { MarkdownView, type App, type Editor, type TFile } from "obsidian";

/**
 * The editors of `typedIn` that still show their note, without reading their text.
 * Those that do not are taken out of `typedIn`: their text is saved by then.
 */
export function openOccurrenceEditors(app: App, typedIn: Map<TFile, Editor>): Map<TFile, Editor> {
	const showing = new Map<Editor, TFile | null>();
	for (const { view } of app.workspace.getLeavesOfType("markdown")) {
		if (view instanceof MarkdownView) showing.set(view.editor, view.file);
	}
	for (const [file, editor] of typedIn) if (showing.get(editor) !== file) typedIn.delete(file);
	return new Map(typedIn);
}
