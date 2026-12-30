/**
 * editor/replaceAndPlace.ts — write text and put the cursor in it, as one step.
 *
 * Two steps, `replaceRange` and then `setCursor`, go wrong in a table. Live Preview
 * edits the cell the cursor is in with a small editor of its own, and that one keeps
 * the old selection: around the text that was just written, so the next key wipes it.
 * One transaction carries both.
 */
import type { Editor, EditorPosition } from "obsidian";

export function replaceAndPlace(
	editor: Editor,
	text: string,
	from: EditorPosition,
	to: EditorPosition,
	cursor: EditorPosition,
): void {
	editor.transaction({ changes: [{ from, to, text }], selection: { from: cursor, to: cursor } });
}
