/**
 * settings/editor/colorRow.ts — the editor's Color row: which palette the
 * callout wears.
 *
 * The control that lists the palettes is paletteCombobox.ts, and the rules for
 * which one a callout's colors read as are in paletteEntryResolution.ts. This
 * joins them to the form: taking a palette, showing the one the pointer is over,
 * naming a new one, and a palette that was deleted while callouts still wear it.
 */
import { Setting } from "obsidian";
import { t } from "../../i18n";
import type { CustomPalette } from "../../types";
import { resolveCurrentModeColors } from "../../ui/ColorCircles";
import { renderInlineLinkHint } from "../../ui/inlineLinkHint";
import {
	bakePaletteColors,
	customPaletteToColorPalette,
	findPaletteWithSameColors,
	generatePaletteId,
	getExtraPalettes,
	getObsidianPalettes,
	type ColorPalette,
} from "../../utils/colorPalettes";
import { bgGradientsEqual, DEFAULT_TEXT_COLOR_DARK, DEFAULT_TEXT_COLOR_LIGHT } from "../../utils/colorUtils";
import { PaletteCombobox, type PaletteEntry } from "../paletteCombobox";
import { PaletteEditorModal } from "../PaletteEditorModal";
import { resolvePaletteEntry } from "../paletteEntryResolution";
import { colorsOf, colorsOfDefinition, sameColors, type EditorColors } from "./editorForm";
import { addFieldResetButton } from "./fieldResetButton";
import type { EditorRowHost } from "./types";

type PaletteSeed = Omit<CustomPalette, "id" | "name">;

export class ColorRow {
	/**
	 * The colors of a palette the pointer is over, which the preview shows
	 * *instead of* the form's. Kept out of the form on purpose: a hover must not
	 * light up "Save changes", must not repaint the settings list, and above all
	 * must not be what gets saved. Gone once a palette is picked, when the list
	 * closes and before saving.
	 */
	hovered: EditorColors | null = null;
	/**
	 * Set while the callout's palette is not there any more: it was deleted in
	 * Settings. `paletteId` is the id the callout still carries, if it does.
	 */
	private orphan: { paletteId: string | undefined } | null = null;
	private readonly setting: Setting;
	private readonly picker: PaletteCombobox;
	private syncRevert: () => void = () => undefined;

	constructor(
		private readonly host: EditorRowHost,
		listEl: HTMLElement,
		private readonly preview: { isPaused(): boolean; refresh(): void },
	) {
		// The picker is as wide as its palette's name, as every dropdown is, and
		// the ↺ below follows it at the row's end.
		this.setting = new Setting(listEl).setName(t("editor.colors")).setDesc(t("editor.colorsDesc"));
		this.picker = new PaletteCombobox(this.setting.controlEl, {
			// Read again every time, so a palette saved while the window is open
			// is listed.
			entries: () => this.entries(),
			onPreview: (palette) => this.hover(palette ? this.colorsFor(palette) : null),
			onCommit: (entry) => this.select(entry),
			onNewColor: (name) => {
				this.closeList();
				void this.createPalette({ seedName: name });
			},
		});
		this.showCurrent();
		this.addRevert();
	}

	/** The list holds a listener on the document until this is called. */
	destroy(): void {
		this.picker.destroy();
	}

	private entries(): PaletteEntry[] {
		const entry = (palette: ColorPalette): PaletteEntry => ({
			id: palette.id,
			name: palette.name,
			group: palette.group,
			palette,
		});
		return [
			// Custom palettes are user-named, so list them A→Z; the preset
			// groups below keep their curated (non-alphabetical) order.
			...[...this.host.plugin.settings.customPalettes]
				.sort((a, b) => a.name.localeCompare(b.name))
				.map((palette) => entry(customPaletteToColorPalette(palette))),
			...getObsidianPalettes().map(entry),
			...getExtraPalettes().map(entry),
		];
	}

	/**
	 * A built-in's ↺: its shipped colors, compared as the form shows them. The
	 * shipped row holds only the accents, so against the raw row every untouched
	 * built-in would count as changed the moment the window opens.
	 */
	private addRevert(): void {
		const { form, builtInDefault } = this.host;
		if (!builtInDefault) return;
		const shipped = colorsOfDefinition(builtInDefault);
		this.syncRevert = addFieldResetButton(
			this.setting,
			t("editor.resetColors"),
			() => sameColors(form, shipped),
			() => {
				// Before showCurrent, which goes by the id first and would keep
				// showing the palette that was picked last.
				form.paletteId = builtInDefault.paletteId;
				this.apply(shipped);
				this.showCurrent();
			},
		);
	}

	/* ---- the colors ---- */

	/** Show `colors` in the preview without taking them; `null` goes back to the form's own. */
	private hover(colors: EditorColors | null): void {
		if (this.preview.isPaused() || (colors === null && this.hovered === null)) return;
		this.hovered = colors;
		this.preview.refresh();
	}

	/** Write colors into the form — the only way it takes any. */
	private apply(colors: EditorColors): void {
		Object.assign(this.host.form, colorsOf(colors));
		// A real choice replaces whatever the pointer was over.
		this.hovered = null;
		this.syncRevert();
		this.host.formChanged();
	}

	/**
	 * The colors a palette gives this callout. Backgrounds are taken over only
	 * where the palette defines them (a missing one leaves the current tint
	 * alone), while the gradient is replaced always — switching to another
	 * background style must clear a gradient, not leave it behind. Custom
	 * palettes carry their own text colors; presets fall back to the defaults.
	 */
	private colorsFor(palette: ColorPalette): EditorColors {
		const { form } = this.host;
		return {
			colorLight: palette.colorLight,
			colorDark: palette.colorDark,
			bgColorLight: palette.bgColorLight ?? form.bgColorLight,
			bgColorDark: palette.bgColorDark ?? form.bgColorDark,
			bgGradient: palette.bgGradient,
			transparentBg: palette.transparentBg === true,
			textColorLight: palette.textColorLight ?? DEFAULT_TEXT_COLOR_LIGHT,
			textColorDark: palette.textColorDark ?? DEFAULT_TEXT_COLOR_DARK,
		};
	}

	/**
	 * Take a palette as the callout's color: the one way it happens, whether the
	 * user picked it from the list, named it just now or was offered it instead
	 * of a second one with the same colors.
	 */
	private select(entry: Pick<PaletteEntry, "id" | "name" | "palette">): void {
		this.host.form.paletteId = entry.id;
		this.apply(this.colorsFor(entry.palette));
		this.show(entry.id, entry.name, null);
	}

	/* ---- what the row shows ---- */

	/**
	 * Show the palette the form's colors belong to. Goes by the saved
	 * `paletteId` first, which survives a palette's colors being edited, then by
	 * the colors, for callouts saved before the id existed.
	 *
	 * With no match, `form.paletteId` is deliberately KEPT. It is the only thing
	 * identifying which deleted palette this callout belonged to, and every
	 * callout orphaned by that deletion carries the same one — so it is what lets
	 * saving the color again from any one of them regroup the rest.
	 */
	private showCurrent(): void {
		const { form } = this.host;
		const resolved = resolvePaletteEntry(this.entries(), form.paletteId, (palette) =>
			paletteHasColors(palette, form),
		);
		if (resolved) {
			form.paletteId = resolved.paletteId;
			this.show(resolved.entry.id, resolved.entry.name, null);
		} else {
			// No palette to point at, but the field must still say what
			// happened rather than sit empty.
			this.show("", t("editor.paletteDeleted"), { paletteId: form.paletteId });
		}
	}

	private show(id: string, name: string, orphan: ColorRow["orphan"]): void {
		this.picker.setSelection(id, name);
		// Drawn from the form rather than from the palette, so "Deleted color",
		// where there is no palette to read, needs no case of its own.
		this.picker.renderLead(resolveCurrentModeColors(this.host.form));
		if ((this.orphan === null) !== (orphan === null)) this.describe(orphan !== null);
		this.orphan = orphan;
		// `paletteId` is part of what Save looks at, and it may have changed.
		this.host.saveStateChanged();
	}

	/**
	 * The row's normal sentence, or "your saved color was deleted" with the one
	 * action that gets out of it.
	 */
	private describe(deleted: boolean): void {
		if (!deleted) {
			this.setting.setDesc(t("editor.colorsDesc"));
			return;
		}
		this.setting.setDesc("");
		renderInlineLinkHint(this.setting.descEl, {
			textKey: "editor.colorsDescDeleted",
			linkKey: "editor.colorsDescDeletedLink",
			onClick: () => this.revive(),
		});
	}

	/* ---- new palettes ---- */

	/** Before a window opens over this one: no list, and no color that was only hovered. */
	private closeList(): void {
		this.hover(null);
		this.picker.close();
	}

	/**
	 * Save a deleted palette again, from this callout's own colors, so all that is
	 * left to do is name it.
	 */
	private revive(): void {
		const orphanId = this.orphan?.paletteId;
		this.closeList();
		const seed = seedFrom(this.host.form);
		// A saved palette may already carry exactly these colors — the user made
		// it again from the settings list, or another group was revived onto them
		// first. No vault may hold two palettes with the same colors, so the
		// window would open on something it refuses to save. Link the group to
		// what exists, which is what reviving was asking for in the first place.
		const twin = findPaletteWithSameColors(
			{ id: "", name: "", group: "custom", ...seed },
			this.host.plugin.settings.customPalettes,
		);
		if (twin) this.adoptExisting(twin.id, orphanId);
		else void this.createPalette({ seed }, orphanId);
	}

	/**
	 * Name a new palette in the same window the settings page uses, and take it.
	 * Every other callout that wore the deleted palette `orphanId` follows it.
	 */
	private async createPalette(start: { seedName?: string; seed?: PaletteSeed }, orphanId?: string): Promise<void> {
		const { plugin } = this.host;
		const { customPalettes } = plugin.settings;
		const result = await new PaletteEditorModal(plugin, {
			...start,
			takenNames: customPalettes.map((palette) => palette.name),
			takenColors: customPalettes,
			// The way out when the colors are another palette's already: that
			// palette, instead of a Save button that will not move.
			onUseExisting: (paletteId) => this.adoptExisting(paletteId, orphanId),
		}).openAndWait();
		if (!result) return;
		const saved: CustomPalette = { id: generatePaletteId(), ...result };
		const palette = customPaletteToColorPalette(saved);
		// Pushed rather than `addPalette`d: that would also adopt orphans, and
		// this callout's own row is the editor's until Save. One round for all of
		// it, announced even when no other callout follows: the new name is a
		// metadata color word.
		plugin.registry.batch(() => {
			plugin.settings.customPalettes.push(saved);
			if (orphanId) this.regroup(orphanId, palette);
			plugin.registry.settingsChanged();
		});
		// After the registry work, not before: one write then covers the new
		// palette AND the callouts that follow it.
		await plugin.saveSettings();
		this.select({ id: palette.id, name: palette.name, palette });
	}

	/** Take a palette that is saved already, and bring the deleted one's other callouts along. */
	private adoptExisting(paletteId: string, orphanId?: string): void {
		const entry = this.entries().find((e) => e.id === paletteId);
		if (!entry) return;
		if (orphanId) {
			this.regroup(orphanId, entry.palette);
			void this.host.plugin.saveSettings();
		}
		this.select(entry);
	}

	/**
	 * Point the callouts that wore `orphanId` at `palette`, then repaint them the
	 * way an edited palette does, so they match it even if its colors differ. This
	 * callout is left out of both: the editor owns its own row until Save.
	 */
	private regroup(orphanId: string, palette: ColorPalette): void {
		const { registry } = this.host.plugin;
		registry.relinkPalette(orphanId, palette.id, this.host.existingId());
		registry.applyPaletteColors(palette.id, bakePaletteColors(palette));
	}
}

/**
 * Does `palette` give these colors?
 *
 * Transparency is compared first and alone, and it decides whether the
 * backgrounds are even the right question. A "None" palette keeps the hexes (and
 * any gradient) that a switch back to Solid would restore, while a transparent
 * callout saves none of them — so under transparency the accent is all there is
 * to match on.
 */
function paletteHasColors(palette: ColorPalette, colors: EditorColors): boolean {
	const same = (a: string | undefined, b: string): boolean => (a ?? "").toLowerCase() === b.toLowerCase();
	return (
		(palette.transparentBg === true) === colors.transparentBg &&
		same(palette.colorLight, colors.colorLight) &&
		same(palette.colorDark, colors.colorDark) &&
		(colors.transparentBg ||
			(same(palette.bgColorLight, colors.bgColorLight) &&
				same(palette.bgColorDark, colors.bgColorDark) &&
				bgGradientsEqual(palette.bgGradient, colors.bgGradient)))
	);
}

/**
 * The form's colors as the start of a new palette.
 *
 * Safe under `transparentBg`: the form always holds real background colors
 * beside the flag, and a `CustomPalette` wants exactly that. The flag is added
 * only when on, because writers omit the key instead of writing `false`.
 *
 * `colorMode: "advanced"` is deliberate. Nothing guarantees these six colors can
 * be derived from one base color — a callout may carry a hand-picked background
 * that the single Base swatch cannot express. The advanced grid shows them as
 * they are, and keeps them: the Intensity slider beside the simple control
 * derives all six again on a single drag. The grid's "prefer a single base color"
 * link is the way back.
 */
function seedFrom(colors: EditorColors): PaletteSeed {
	const { transparentBg, ...seed } = colorsOf(colors);
	return { ...seed, ...(transparentBg ? { transparentBg: true as const } : {}), colorMode: "advanced" };
}
