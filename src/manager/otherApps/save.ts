/**
 * manager/otherApps/save.ts — the two files that show the user's callouts in an
 * app that is not Obsidian: the stylesheet, and a copy of a note.
 *
 * Both are handed to the user (`utils/downloadText.ts`), so each lands where they
 * keep such files. Neither is written into the vault, and the note does not change.
 *
 * Who calls it. The export window saves the stylesheet
 * (`settings/ExportFormatModal.ts`). A command (`editor/commands.ts`) and the
 * menu of a note ({@link registerNoteCopyMenu}) save a copy.
 */
import { MarkdownView, TFile, type App, type Plugin } from "obsidian";
import { t } from "../../i18n";
import { showNotice } from "../../ui/mascot/mascotNotices";
import type { DrawnBlock } from "../../utils/blockStyleChoice";
import { downloadText } from "../../utils/downloadText";
import { blockArtwork, webBundleDefinitions, type WebExportPlugin } from "../web/webData";
import { noteCopy } from "./noteCopy";
import { otherAppsStylesheet } from "./stylesheet";

/** The icon of the command and of the menu item. */
export const NOTE_COPY_ICON = "file-output";

/** What someone who opens the file has to know. In English, like every file that this plugin makes. */
const ABOUT = `/*
 * Your callouts for apps other than Obsidian, made by Callout Studio.
 *
 * Give this file to an app that shows Markdown and accepts CSS. Then open in it
 * a note that you saved with the command "Save a copy for other apps". A note
 * that was not saved that way shows no callouts.
 *
 * This file does not update itself. After you change a callout, export it
 * again: Settings → Callout Studio → Export callouts.
 *
 * The dark colors are used when the computer is in dark mode. In VS Code, its
 * own theme decides.
 */`;

/**
 * Save the stylesheet. An icon that has not arrived on this device yet is saved
 * as the note shows it, as a pencil. `drawn` is how Obsidian and the theme draw a
 * block callout here, for what the user left to them.
 */
export async function saveOtherAppsStylesheet(
	plugin: WebExportPlugin & { app: App },
	drawn: DrawnBlock,
): Promise<void> {
	const { app, registry } = plugin;
	// Each drawing is a picture of its own in the stylesheet, so they can share one token.
	const css = otherAppsStylesheet(webBundleDefinitions(plugin), registry.settings, drawn, (def) =>
		blockArtwork(def, registry, "0"),
	);
	await downloadText(app, `${ABOUT}\n\n${css}\n`, "callout-studio-other-apps.css", "text/css");
}

/**
 * The note as it is now. Obsidian writes an edit to the file only after a moment,
 * so a tab that shows the note does it here at once. The text of the tab itself
 * is not to be trusted: a tab that is still opening the note has the one before.
 */
async function currentText(app: App, file: TFile): Promise<string> {
	for (const { view } of app.workspace.getLeavesOfType("markdown")) {
		if (view instanceof MarkdownView && view.file === file) await view.save();
	}
	return app.vault.read(file);
}

/** Save a copy of `file` that shows its callouts in another app. */
export async function saveNoteCopy(plugin: WebExportPlugin & { app: App }, file: TFile): Promise<void> {
	try {
		const text = await currentText(plugin.app, file);
		const copy = noteCopy(text, webBundleDefinitions(plugin), plugin.registry.settings);
		if (copy === null) {
			showNotice("notFound", t("notice.noteCopyNoCallouts"));
			return;
		}
		// A name of its own, so that it cannot replace the note when it is saved next to it.
		const name = `${t("noteCopy.fileName", { name: file.basename })}.md`;
		if (!(await downloadText(plugin.app, copy, name, "text/markdown"))) return;
		showNotice(
			"info",
			t("notice.noteCopyNeedsCss", { export: t("settings.exportTitle"), format: t("export.formatOtherApps") }),
		);
	} catch (error) {
		console.warn("[callout-studio] Could not make a copy of a note for other apps.", error);
		showNotice("problem", t("notice.noteCopyFailed"));
	}
}

/**
 * The item in the menu of a note: in the file explorer, on a tab and in the note
 * itself. `isOn` is asked each time, because the user can turn the command off.
 */
export function registerNoteCopyMenu(plugin: Plugin & WebExportPlugin, isOn: () => boolean): void {
	plugin.registerEvent(
		plugin.app.workspace.on("file-menu", (menu, file) => {
			if (!(file instanceof TFile) || file.extension !== "md" || !isOn()) return;
			menu.addItem((item) =>
				item
					.setTitle(t("cmd.saveNoteCopy"))
					.setIcon(NOTE_COPY_ICON)
					// Obsidian's own section for "Make a copy" and "Export to PDF".
					.setSection("action")
					.onClick(() => void saveNoteCopy(plugin, file)),
			);
		}),
	);
}
