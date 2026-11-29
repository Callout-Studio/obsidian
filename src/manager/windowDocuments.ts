/**
 * manager/windowDocuments.ts — finding every window this plugin draws in.
 *
 * Obsidian draws into more than the main window: pop-outs, the 1.14 Settings
 * window, and the hidden window a PDF export prints from. Pop-outs announce
 * themselves (`window-open`); the Settings window and the PDF export's window
 * do not, and are found where a callout is drawn in them — a markdown
 * post-processor, and an editor extension for Live Preview.
 */
import type { App, EventRef, MarkdownPostProcessor } from "obsidian";
import type { Extension } from "@codemirror/state";
import { ViewPlugin } from "@codemirror/view";

export interface WindowDocumentsHost {
	app: App;
	registerEvent(ref: EventRef): void;
	registerMarkdownPostProcessor(processor: MarkdownPostProcessor): MarkdownPostProcessor;
	registerEditorExtension(extension: Extension): void;
}

/**
 * Hand each window's document to `meet` as it is found, and to `leave` when
 * its window closes. `meet` sees the same document many times, so it must
 * cost nothing the second time.
 */
export function watchWindowDocuments(
	host: WindowDocumentsHost,
	meet: (doc: Document) => void,
	leave: (doc: Document) => void,
): void {
	host.registerEvent(host.app.workspace.on("window-open", (_win, win) => meet(win.document)));
	host.registerEvent(host.app.workspace.on("window-close", (_win, win) => leave(win.document)));
	host.registerMarkdownPostProcessor((el) => {
		meet(el.ownerDocument);
		meet(activeDocument);
	});
	host.registerEditorExtension(
		ViewPlugin.define((view) => {
			meet(view.dom.ownerDocument);
			return {};
		}),
	);
}
