/**
 * settings/editor/editorForm.ts — what the callout editor holds while it is open.
 *
 * One object with every field of the form. The rows write into it, and
 * everything else is made from it here: the draft the preview draws, the state
 * Save takes, and the two snapshots that tell whether something changed. A new
 * field is added to {@link EditorForm} and {@link createEditorForm}, and the
 * snapshots and Save have it without being told.
 */
import { DEFAULT_NEW_CALLOUT_PALETTE_ID, getDefaultNewCalloutPalette } from "../../utils/colorPalettes";
import { PREVIEW_PLACEHOLDER_ID } from "../../constants";
import { t } from "../../i18n";
import type { BgGradient, CalloutDefinition, CalloutIcon, CalloutRenderRole } from "../../types";
import { sanitizeCalloutIdInput } from "../../utils/calloutId";
import { bgTintFor, DEFAULT_TEXT_COLOR_DARK, DEFAULT_TEXT_COLOR_LIGHT } from "../../utils/colorUtils";
import { buildIconAdjust, resolveIconAdjust, type ResolvedIconAdjust } from "../../utils/iconAdjust";
import { hasAuthoredBackground, hasAuthoredTextColors } from "./authoredStyle";
import { definitionIconAdjustFields } from "./definitionIconAdjust";
import type { CalloutEditorOptions } from "./types";

/**
 * The colors of the form: exactly the fields a palette writes. Also the shape
 * of a color the pointer is only over, which the form never takes (see
 * `ColorRow.hovered`).
 */
export interface EditorColors {
	colorLight: string;
	colorDark: string;
	bgColorLight: string;
	bgColorDark: string;
	/** Background gradient baked from the applied palette, if any. */
	bgGradient?: BgGradient;
	/**
	 * Paint no background. A separate axis from the two colors above, which
	 * stay real colors in the form even while this is on: a swatch has to show
	 * something, and a palette is matched by comparing them. The unused color is
	 * just not saved; see `performCalloutEditorSave`.
	 */
	transparentBg: boolean;
	textColorLight: string;
	textColorDark: string;
}

export interface EditorForm extends EditorColors {
	displayName: string;
	calloutId: string;
	aliases: string[];
	icon: CalloutIcon;
	/**
	 * Draw this callout with no icon. `icon` above is left holding whatever was
	 * last picked, so the tile's ⓧ is undoable: re-opening the picker lands on
	 * that exact drawing, already highlighted.
	 */
	hideIcon: boolean;
	foldable: boolean;
	defaultFolded: boolean;
	/**
	 * Icon size and offsets, one independent triple per render role. Resolving
	 * them at open (rather than leaving roles sharing the old single value) is
	 * what keeps the three groups independent: dragging Block callout never
	 * drags Heading along behind it.
	 */
	iconAdjust: Record<CalloutRenderRole, ResolvedIconAdjust>;
	/** Id of the palette (custom or preset) these colors came from, if any. */
	paletteId?: string;
}

/**
 * The form as Save, the dirty check and the question about the notes take it.
 *
 * `hideIcon` and `transparentBg` are a plain `false` here when off. A definition
 * stores them as `true` or not at all, so Save has to drop the key.
 */
export type CalloutEditorSaveState = Omit<EditorForm, "iconAdjust"> & {
	/** Per-role icon adjustment; see `CalloutDefinition.iconAdjust`. */
	iconAdjust?: CalloutDefinition["iconAdjust"];
	iconOffsetX: number;
	iconOffsetY: number;
	iconSize: number;
};

/**
 * Derive a callout ID from the display name. Spaces are preserved (the ID may be
 * a readable label like "multi word callout"); the shared sanitizer lowercases,
 * restricts the charset, and collapses and trims runs.
 */
export function idFromName(displayName: string): string {
	return sanitizeCalloutIdInput(displayName);
}

/**
 * Derive a display name from a typed ID: a capital first letter, and everything
 * else (spaces, dashes) intact, so {@link idFromName} on the result gives the
 * same ID. Scripts without capitals (e.g. Hebrew) pass through unchanged.
 */
export function nameFromId(id: string): string {
	return id.replace(/^\p{L}/u, (c) => c.toUpperCase());
}

/**
 * The colors a definition shows in the form. Most definitions hold only the two
 * accents, and the rest is derived, so what is missing is filled in here.
 *
 * A transparent definition carries no backgrounds, so they fall back to the
 * accent's tint and sit unused until a color is picked again.
 */
export function colorsOfDefinition(
	def: Pick<CalloutDefinition, "colorLight" | "colorDark"> & Partial<CalloutDefinition>,
): EditorColors {
	return {
		colorLight: def.colorLight,
		colorDark: def.colorDark,
		bgColorLight: def.bgColorLight ?? bgTintFor(def.colorLight, false),
		bgColorDark: def.bgColorDark ?? bgTintFor(def.colorDark, true),
		bgGradient: def.bgGradient ? { ...def.bgGradient } : undefined,
		transparentBg: def.transparentBg === true,
		textColorLight: def.textColorLight ?? DEFAULT_TEXT_COLOR_LIGHT,
		textColorDark: def.textColorDark ?? DEFAULT_TEXT_COLOR_DARK,
	};
}

/** The colors of the form alone, as a copy. */
export function colorsOf(form: EditorColors): EditorColors {
	return {
		colorLight: form.colorLight,
		colorDark: form.colorDark,
		bgColorLight: form.bgColorLight,
		bgColorDark: form.bgColorDark,
		bgGradient: form.bgGradient ? { ...form.bgGradient } : undefined,
		transparentBg: form.transparentBg,
		textColorLight: form.textColorLight,
		textColorDark: form.textColorDark,
	};
}

export function sameColors(a: EditorColors, b: EditorColors): boolean {
	// Both through `colorsOf`, which lists the fields in one order.
	return JSON.stringify(colorsOf(a)) === JSON.stringify(colorsOf(b));
}

/**
 * The form as it opens: on `existing`, or on `fallback` — the user's default
 * fallback callout — for a new one.
 *
 * Every new callout starts from the fallback, not just the autocomplete one:
 * that is the callout whose own description promises unrecognized types inherit
 * its style, so a callout being created should open looking the same whichever
 * button opened this editor.
 */
export function createEditorForm(
	existing: CalloutDefinition | undefined,
	fallback: CalloutDefinition | undefined,
	options: CalloutEditorOptions = {},
): EditorForm {
	const seed = existing ?? fallback;
	return {
		displayName: existing?.displayName ?? options.seedDisplayName ?? "",
		calloutId: existing?.id ?? options.seedCalloutId ?? idFromName(options.seedDisplayName ?? ""),
		aliases: [...(existing?.aliases ?? [])],
		icon: seed?.icon ? { ...seed.icon } : { type: "lucide", value: "lucide-pencil" },
		hideIcon: seed?.hideIcon === true,
		...colorsOfDefinition(seed ?? defaultAccents()),
		foldable: seed?.foldable ?? false,
		defaultFolded: seed?.defaultFolded ?? false,
		// `resolveIconAdjust` falls a role back to the older single value and
		// clamps, so data written before per-role adjustment opens with all three
		// groups showing that shared value — exactly what it renders as today.
		iconAdjust: {
			regular: resolveIconAdjust(seed, "regular"),
			heading: resolveIconAdjust(seed, "heading"),
			inline: resolveIconAdjust(seed, "inline"),
		},
		// Keyed off whether there is a seed at all, NOT `seed?.paletteId ?? blue`:
		// a fallback saved before paletteId existed carries none, and defaulting it
		// to blue would label the dropdown "Blue" over that callout's real colors.
		paletteId: seed ? seed.paletteId : DEFAULT_NEW_CALLOUT_PALETTE_ID,
	};
}

/**
 * Last resort for the accents, reached only if the registry holds neither the
 * configured fallback nor `note`. It must be a real palette: colors matching
 * none open the dropdown reading "Deleted color". Accents only: the backgrounds
 * stay derived from them.
 */
function defaultAccents(): Pick<CalloutDefinition, "colorLight" | "colorDark"> {
	const { colorLight, colorDark } = getDefaultNewCalloutPalette();
	return { colorLight, colorDark };
}

/**
 * Make the main ID the one the name gives, as the editor keeps it from then on.
 * For an older row where it is another ID, that ID becomes the first alias;
 * nothing is saved until the user saves. When the name is empty but an ID exists
 * (seeded from autocomplete), the name is derived from the ID instead.
 */
export function linkIdToName(form: EditorForm): void {
	const name = form.displayName.trim();
	if (!name) {
		if (form.calloutId) form.displayName = nameFromId(form.calloutId);
		return;
	}
	// A name with nothing an ID may hold (e.g. "!!!") keeps the current ID.
	const linked = idFromName(name) || form.calloutId;
	if (!linked || linked === form.calloutId) return;
	const rest = [form.calloutId, ...form.aliases].filter((id) => id && id !== linked);
	form.calloutId = linked;
	form.aliases = [...new Set(rest)];
}

/**
 * The form in the shape a `CalloutDefinition` stores it.
 *
 * `regular` is mirrored into the older flat trio on the way out. That is what an
 * older build reads (applying it to all three roles, as it always did), what the
 * import validator's range checks see, and what `resolveIconAdjust` falls back
 * to for a role left at its defaults — so the mirror is needed, not just a
 * courtesy to old versions.
 */
export function saveStateOf(form: EditorForm): CalloutEditorSaveState {
	const { regular } = form.iconAdjust;
	return {
		...form,
		aliases: [...form.aliases],
		iconAdjust: buildIconAdjust(form.iconAdjust),
		iconOffsetX: regular.offsetX,
		iconOffsetY: regular.offsetY,
		iconSize: regular.size,
	};
}

/** The part of the form that is the callout's look: no name, no IDs, no palette link. */
export function styleStateOf(form: EditorForm): CalloutEditorSaveState {
	return { ...saveStateOf(form), displayName: "", calloutId: "", aliases: [], paletteId: undefined };
}

/** The name the preview writes: the callout's own, or a stand-in while it has none. */
export function shownName(form: EditorForm): string {
	return form.displayName.trim() || t("editor.untitledCallout");
}

/**
 * The form as the definition the preview draws, in `colors`: the form's own, or
 * a palette the pointer is over.
 *
 * It is registered under the reserved `PREVIEW_PLACEHOLDER_ID`, always, so the
 * draft reaches the preview pane alone: every note, settings row and the main
 * stylesheet keep showing the saved callout until Save (see
 * `CSSInjector.repaintPreview`). The ownership fields below (`builtIn`,
 * `source`, and the empty `aliases`) describe that stand-in; where the
 * stylesheet needs the real callout's identity, the registry stamps the draft
 * with it (`CalloutRegistry.standInIdentity`) — so don't try to derive them here.
 *
 * The `hasAuthored…` gates are what keep the draft *faithful*: the preview must
 * render as the callout would once saved, so a field Save would leave out is
 * left out here too. A derived background replaces Obsidian's own 10% fill with
 * a stronger tint, and any extra field at all makes a built-in count as changed,
 * dropping its deference to the theme's `--callout-*` variables.
 */
export function draftDefinition(
	form: EditorForm,
	colors: EditorColors,
	baseline: CalloutDefinition | undefined,
	builtInDefault: CalloutDefinition | undefined,
): CalloutDefinition {
	return {
		id: PREVIEW_PLACEHOLDER_ID,
		displayName: shownName(form),
		icon: { ...form.icon },
		// `true`-or-absent, as on a saved definition: a literal `false` would
		// read as an edit of a built-in.
		...(form.hideIcon ? { hideIcon: true as const } : {}),
		colorLight: colors.colorLight,
		colorDark: colors.colorDark,
		// Omitted rather than set to undefined: an absent background is what
		// leaves Obsidian's translucent fill in place, which is what lets nested
		// callouts step.
		...(hasAuthoredBackground(colors)
			? { bgColorLight: colors.bgColorLight, bgColorDark: colors.bgColorDark }
			: {}),
		bgGradient: colors.transparentBg ? undefined : colors.bgGradient,
		...(hasAuthoredTextColors(baseline, colors.textColorLight, colors.textColorDark)
			? { textColorLight: colors.textColorLight, textColorDark: colors.textColorDark }
			: {}),
		foldable: form.foldable,
		defaultFolded: form.defaultFolded,
		// A full built-in reset restores the shipped raw fields too: explicit
		// 0 / 0 / 1 would render the same but still count as a customization.
		...definitionIconAdjustFields(saveStateOf(form), baseline, undefined, builtInDefault),
		aliases: [],
		builtIn: false,
		source: "user",
		...(colors.transparentBg ? { transparentBg: true as const } : {}),
	};
}

/**
 * The markdown the preview shows: a small note with all three roles. A heading
 * callout opens it, an inline callout sits in the paragraph below, and the block
 * callout closes it. The trailing blank line keeps the read-only caret outside
 * that last block (see LiveCalloutPreview's focus policy).
 *
 * Written with the reserved placeholder id the draft is registered under, not
 * the callout's own.
 */
export function sampleText(form: EditorForm): string {
	const id = PREVIEW_PLACEHOLDER_ID;
	const name = shownName(form);
	// Reflect the fold setting so a folded default previews collapsed. Only
	// the blockquote takes a marker — on a heading it would be title text.
	const mark = form.foldable ? (form.defaultFolded ? "-" : "+") : "";
	return [
		`## [!${id}] ${name}`,
		"",
		// Functions, not strings, as the replacements: a string replacement
		// reads `$&`, `$$` and `` $` `` in the name as patterns.
		t("editor.sampleInlineText")
			.replace("{id}", () => id)
			.replace("{title}", () => name),
		"",
		`> [!${id}]${mark} ${name}`,
		`> ${t("editor.loremIpsumShort")}`,
		"",
	].join("\n");
}
