/**
 * settings/ExportFormatModal.ts — Chooser shown by the settings tab's Export
 * button: a Callout Studio backup, or the CSS for apps other than Obsidian.
 *
 * The mirror image of {@link ImportSourceModal}, and deliberately so — Import
 * has been one row opening a chooser for a while, and a second top-level row
 * for one more export format would have left the two halves of "Import /
 * export" shaped differently for no reason the user could see.
 *
 * The formats are not just file extensions, which is why this is a modal with a
 * line of prose per row rather than a menu: a backup brings a setup back, and
 * the CSS only shows callouts somewhere else (`manager/otherApps/`). Each format
 * is a row with its own button (settings/choiceRow.ts), in one of Obsidian's
 * setting groups, as Import's source chooser draws its sources.
 *
 * The website export is not a row here. Until 2026-11-16 it was a third one,
 * leading to Publish to the web; it said again what that feature's own row
 * on the main page says, and the row has a box of its own there now
 * (`declarative/mainPageGroups.ts`).
 */
import { Modal, SettingGroup } from "obsidian";
import { t } from "../i18n";
import { saveOtherAppsStylesheet } from "../manager/otherApps/save";
import { applyModalChrome } from "./modalChrome";
import { addChoiceRow, type ChoiceRowSpec } from "./choiceRow";
import type { SettingsContext } from "./sections/types";
import { measureBlockLook } from "./naturalBlockLook";
import { downloadText } from "../utils/downloadText";

export class ExportFormatModal extends Modal {
	constructor(private readonly ctx: SettingsContext) {
		super(ctx.app);
	}

	onOpen(): void {
		this.modalEl.addClass("callout-studio-export-format-modal");
		// No footer: each row's button is the action.
		applyModalChrome(this);
		this.setTitle(t("export.chooseFormat"));

		const group = new SettingGroup(this.contentEl);
		const formats: ChoiceRowSpec[] = [
			{
				icon: "paintbrush",
				title: t("export.formatJson"),
				desc: t("export.formatJsonDesc"),
				recommended: true,
				// "…": the browser's save dialog asks where the file goes.
				buttonText: t("settings.export"),
				onActivate: () => {
					this.close();
					exportCalloutsJSON(this.ctx);
				},
			},
			{
				icon: "app-window",
				title: t("export.formatOtherApps"),
				desc: t("export.formatOtherAppsDesc", { command: t("cmd.saveNoteCopy") }),
				buttonText: t("settings.export"),
				onActivate: () => {
					this.close();
					// Measured where the notes are: the settings can be a window of their own.
					const drawn = measureBlockLook(this.app.workspace.containerEl.ownerDocument);
					void saveOtherAppsStylesheet(this.ctx.plugin, drawn);
				},
			},
		];

		for (const format of formats) addChoiceRow(group, format);
	}

	onClose(): void {
		this.contentEl.empty();
	}
}

/**
 * The Callout Studio backup: callouts plus every plugin setting (menu config,
 * role toggles, palettes, user images), handed to the browser's download
 * dialog so it lands wherever the user keeps their files.
 */
function exportCalloutsJSON(ctx: SettingsContext): void {
	void downloadText(ctx.app, ctx.plugin.registry.exportToJSONv2(), "callout-studio-export.json");
}
