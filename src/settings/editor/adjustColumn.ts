/**
 * settings/editor/adjustColumn.ts — the column beside the preview: the icon's
 * size and place in each of the three roles, whether a picture follows the
 * callout's color, and the hidden Foldable setting.
 */
import { SettingGroup } from "obsidian";
import type { ToggleComponent } from "obsidian";
import { t } from "../../i18n";
import { findUserImage } from "../../icons/packs/userImages";
import type { CalloutRenderRole } from "../../types";
import { SelectDropdown } from "../../ui/selectDropdown";
import { settingGroupEl } from "../../ui/settingGroupEl";
import { resolveIconAdjust } from "../../utils/iconAdjust";
import { renderIconAdjustGroup } from "./iconAdjustGroup";
import type { EditorRowHost } from "./types";

/**
 * The order the three boxes are stacked in — display order only, deliberately
 * not `CALLOUT_RENDER_ROLES`: that constant is what the CSS, cache and import
 * sweeps iterate, and reordering it to suit this panel would move behaviour to
 * serve a layout.
 *
 * Block callout closes the group rather than opening it. Its icon is the one that
 * already sits right by default, so it is the least likely of the three to be
 * touched, while the two token roles — which share a baseline-aligned icon and
 * so are the ones a nudge is usually for — lead.
 */
const ICON_ADJUST_ORDER: readonly CalloutRenderRole[] = ["heading", "inline", "regular"];

export interface AdjustColumnCallbacks {
	/** A slider moved; many of these can come in one frame. */
	onSlide(): void;
	/** The picture's color switch wrote into the form's icon. */
	onRecolor(): void;
}

/**
 * Build the column in `columnEl`. Returns what shows and hides its parts for the
 * form's current icon, to call whenever the icon changes.
 */
export function addAdjustColumn(
	host: EditorRowHost,
	columnEl: HTMLElement,
	callbacks: AdjustColumnCallbacks,
): () => void {
	const { form, builtInDefault } = host;
	// Stacked rather than tabbed so all nine values stay on screen at once
	// with no mode to remember; the preview column is sticky (styles.css),
	// so it stays in view while this column scrolls.
	const roleBoxes = ICON_ADJUST_ORDER.map((role) =>
		renderIconAdjustGroup(
			columnEl,
			role,
			form.iconAdjust[role],
			() => callbacks.onSlide(),
			builtInDefault ? resolveIconAdjust(builtInDefault, role) : undefined,
		),
	);
	const syncPicture = addPictureGroup(host, columnEl, callbacks);
	addFoldSection(host, columnEl);

	const sync = (): void => {
		// Size and offset describe an icon, so with none there is nothing for
		// nine sliders to move — and their values are kept, not reset, so
		// turning the icon back on restores the nudges with it.
		for (const box of roleBoxes) box.toggleClass("cs-hidden", form.hideIcon);
		syncPicture();
	};
	sync();
	return sync;
}

/**
 * Only a picture has anything to say here, so the group hides itself for every
 * other icon rather than showing a switch that does nothing.
 */
function addPictureGroup(host: EditorRowHost, columnEl: HTMLElement, callbacks: AdjustColumnCallbacks): () => void {
	const { form } = host;
	let recolorToggle: ToggleComponent | null = null;
	const group = new SettingGroup(columnEl)
		.setHeading(t("editor.picture"))
		.addClass("cs-editor-group")
		.addSetting((setting) => {
			setting.setName(t("iconPicker.customRecolor")).addToggle((toggle) => {
				recolorToggle = toggle;
				toggle.onChange((value: boolean) => {
					// Straight onto the icon, which Save and the dirty check
					// already carry — so this stages like every other field
					// here, and Cancel puts it back.
					form.icon = { ...form.icon, recolor: value };
					callbacks.onRecolor();
					host.formChanged();
				});
			});
		});
	const groupEl = settingGroupEl(group);
	return () => {
		const picture = !form.hideIcon && form.icon.type === "image" ? findUserImage(form.icon.value) : undefined;
		// A mask is a stencil, so only a flat drawing can follow the callout;
		// a photo would come out a silhouette. Rather than showing the switch
		// disabled beside a line of prose explaining why, the box just stays
		// out of the way for a raster picture.
		const canFollow = picture?.format === "svg";
		groupEl.toggleClass("cs-hidden", !canFollow);
		if (canFollow) recolorToggle?.setValue(form.icon.recolor === true);
	};
}

type FoldChoice = "off" | "open" | "closed";

/**
 * Foldable is hidden from the window for now. It works and is saved; removing
 * `foldSection.hide()` brings it back.
 */
function addFoldSection(host: EditorRowHost, columnEl: HTMLElement): void {
	const { form } = host;
	const foldSection = columnEl.createDiv({
		cls: "callout-studio-adjust-section callout-studio-fold-section",
	});
	foldSection.hide();
	foldSection.createDiv({ cls: "callout-studio-adjust-header", text: t("editor.foldable") });
	foldSection.createDiv({ cls: "callout-studio-fold-desc", text: t("editor.foldableDesc") });
	const foldControl = foldSection.createDiv({ cls: "callout-studio-fold-control" });
	const options: { value: FoldChoice; label: string }[] = [
		{ value: "off", label: t("editor.foldOff") },
		{ value: "open", label: t("editor.foldOpen") },
		{ value: "closed", label: t("editor.foldClosed") },
	];
	// Obsidian's dropdown and menu, as every plain choice (ui/selectDropdown.ts).
	new SelectDropdown(foldControl, t("editor.foldable"))
		.setOptions(options)
		.setValue(!form.foldable ? "off" : form.defaultFolded ? "closed" : "open")
		.onChange((value) => {
			form.foldable = value !== "off";
			form.defaultFolded = value === "closed";
			host.formChanged();
		});
}
