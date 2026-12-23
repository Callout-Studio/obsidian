/**
 * settings/editor/iconRow.ts — the editor's Icon row: one tile that shows the
 * icon and opens the picker, a ⓧ that takes the icon off, and a built-in's ↺.
 */
import { Setting, setIcon } from "obsidian";
import { t } from "../../i18n";
import { describeIcon } from "../../icons/describeIcon";
import { iconsEqual } from "../../icons/lucideId";
import type { CalloutIcon } from "../../types";
import { IconPicker } from "../iconpicker";
import { renderCalloutEditorIconPreview } from "./CalloutEditorIconRenderer";
import { shownName } from "./editorForm";
import { addFieldResetButton } from "./fieldResetButton";
import type { EditorRowHost } from "./types";

export class IconRow {
	private readonly setting: Setting;
	private readonly tileWrapEl: HTMLElement;
	private readonly tileEl: HTMLButtonElement;
	private readonly previewEl: HTMLElement;
	private readonly glyphEl: HTMLElement;
	/** Shows the ↺ once the icon differs from the shipped one, and hides it again. */
	syncRevert: () => void = () => undefined;

	/** `onIconChanged` tells the parts of the window that depend on which icon it is. */
	constructor(
		private readonly host: EditorRowHost,
		listEl: HTMLElement,
		private readonly onIconChanged: () => void,
	) {
		// `cs-row-inline` keeps the tile beside the label on the phone instead
		// of on a full-width row of its own — the tile is a fixed 44px box, so
		// the row below it would be mostly empty. See the class in styles.css.
		this.setting = new Setting(listEl).setName(t("editor.icon")).setClass("cs-row-inline").setDesc(this.label());

		// The tile *is* the picker. A preview square beside a "Pick icon" button
		// is two things pointing at one action; the drawing the user is about to
		// replace is the most direct target that action has, so it is the button.
		// The swap arrow is what says so — the icon fades out under it on hover
		// and focus, which is also why it can share the box instead of overlaying
		// it. (An arrow rather than a pencil since the ⓧ moved in beside it: a
		// pencil next to a delete badge reads as two flavours of "edit this".)
		//
		// A wrapper, not the tile itself, because the ⓧ is a second button and a
		// <button> inside a <button> is not parseable HTML — the parser closes the
		// outer one and re-parents the inner. Two siblings also give the two
		// actions two real focus stops and two labels.
		this.tileWrapEl = this.setting.controlEl.createDiv("cs-icon-tile-wrap");
		this.tileEl = this.tileWrapEl.createEl("button", {
			cls: "cs-icon-tile",
			attr: { type: "button" },
		});
		this.previewEl = this.tileEl.createDiv("callout-studio-icon-preview");
		this.glyphEl = this.tileEl.createDiv("cs-icon-tile-edit");
		const clearEl = this.tileWrapEl.createEl("button", {
			cls: "cs-icon-tile-clear",
			attr: { type: "button", "aria-label": t("editor.removeIcon") },
		});
		setIcon(clearEl, "x");

		this.tileEl.addEventListener("click", () => void this.pick());
		clearEl.addEventListener("click", () => this.take(host.form.icon, true));
		this.addRevert();
		this.draw();
	}

	private addRevert(): void {
		const { form, builtInDefault } = this.host;
		if (!builtInDefault) return;
		const hiddenByDefault = builtInDefault.hideIcon === true;
		// `iconsEqual` rather than a string diff because `constants.ts` spells a
		// built-in's icon bare (`pencil`) and the picker spells the same drawing
		// `lucide-pencil` — on a raw compare every built-in offered this button
		// the moment its editor opened, having changed nothing.
		this.syncRevert = addFieldResetButton(
			this.setting,
			t("editor.resetIcon"),
			() => iconsEqual(form.icon, builtInDefault.icon) && form.hideIcon === hiddenByDefault,
			() => this.take({ ...builtInDefault.icon }, hiddenByDefault),
		);
	}

	private async pick(): Promise<void> {
		const { form, plugin } = this.host;
		// `form.icon` even while hidden: the picker seeds its source, style
		// controls and category from the current icon and highlights it in the
		// grid, so an accidental ⓧ is two clicks from undone.
		//
		// The callout's id and name ride along because `form.icon` is a draft
		// until Save: the registry does not know it, yet it is the first thing
		// to warn about when the person deletes the icon library it came from
		// in the picker's Icon libraries window.
		const picker = new IconPicker(plugin, form.icon, {
			id: this.host.existingId(),
			name: shownName(form),
		});
		const picked = await picker.openAndWait();
		// Picking a drawing is how you say you want one. Material icons are
		// already cached by the picker before it closes, so the tile and the
		// preview can draw it at once.
		if (picked) this.take(picked, false);
	}

	/** Put an icon in the form, and show it everywhere the window does. */
	private take(icon: CalloutIcon, hideIcon: boolean): void {
		const { form } = this.host;
		form.icon = icon;
		form.hideIcon = hideIcon;
		this.draw();
		this.host.formChanged();
	}

	/** Everything the row shows, in one place. */
	private draw(): void {
		const { hideIcon, icon } = this.host.form;
		// `is-empty` is the one fact about the ⓧ: styles.css takes the badge out
		// of the layout (and so out of the tab order) from that alone.
		this.tileWrapEl.toggleClass("is-empty", hideIcon);
		this.previewEl.empty();
		this.glyphEl.empty();
		if (!hideIcon) renderCalloutEditorIconPreview(this.host.plugin, icon, this.previewEl);
		setIcon(this.glyphEl, hideIcon ? "plus" : "arrow-left-right");
		this.tileEl.setAttribute("aria-label", t(hideIcon ? "editor.pickIcon" : "editor.replaceIcon"));
		this.setting.setDesc(this.label());
		this.syncRevert();
		this.onIconChanged();
	}

	private label(): string {
		const { hideIcon, icon } = this.host.form;
		if (hideIcon) return t("editor.noIcon");
		return describeIcon(icon, this.host.plugin.settings.userImages ?? []);
	}
}
