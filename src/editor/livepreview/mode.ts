/**
 * editor/livepreview/mode.ts — whether an editor is in Live Preview or in Source
 * mode, and when it moves from one to the other.
 */
import type { EditorState } from "@codemirror/state";
import { editorLivePreviewField } from "obsidian";

/**
 * The `false` matters: nested sub-editors (a table cell) may lack the field
 * entirely, and field() would throw without it.
 */
export function isLivePreview(state: EditorState): boolean {
	return state.field(editorLivePreviewField, false) ?? false;
}

/** Obsidian changes mode in a transaction that touches nothing else, so whoever draws has to ask. */
export function modeChanged(before: EditorState, after: EditorState): boolean {
	return isLivePreview(before) !== isLivePreview(after);
}
