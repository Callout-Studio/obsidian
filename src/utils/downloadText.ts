/**
 * utils/downloadText.ts — hand a text file to the user, so it lands wherever
 * they keep their files rather than inside the vault.
 *
 * On a computer that is the browser's download dialog. On a phone or a tablet an
 * app has none: such a link does nothing there, without an error. Obsidian has its
 * own way there, the one that exports a table: the system opens the file, and the
 * user saves it or sends it on. Older versions of Obsidian do not have it, and
 * then the user is told.
 */
import { Platform, type App, type DataAdapter } from "obsidian";
import { t } from "../i18n";
import { showNotice } from "../ui/mascot/mascotNotices";

/** Undocumented, and only in newer versions, hence optional. */
interface TextFileExporter {
	exportTextFile?(text: string, filename: string): Promise<void>;
}

/** Hand the file over. Gives whether that worked; if it did not, the user knows. */
export async function downloadText(
	app: App,
	text: string,
	filename: string,
	type = "application/json",
): Promise<boolean> {
	if (!Platform.isMobileApp) {
		const url = URL.createObjectURL(new Blob([text], { type }));
		const a = createEl("a");
		a.href = url;
		a.download = filename;
		a.click();
		URL.revokeObjectURL(url);
		return true;
	}
	const adapter = app.vault.adapter as DataAdapter & TextFileExporter;
	try {
		if (adapter.exportTextFile) {
			await adapter.exportTextFile(text, filename);
			return true;
		}
	} catch (error) {
		console.warn("[callout-studio] Could not save a file.", error);
	}
	showNotice("problem", t("notice.fileNotSaved"));
	return false;
}
