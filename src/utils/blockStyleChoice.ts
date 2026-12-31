/**
 * utils/blockStyleChoice.ts — a block callout's corner rounding and the place
 * of its text, each either chosen by the user or left to Obsidian and the
 * theme.
 *
 * Who uses it. Whatever draws a block callout (the vault's stylesheet, the
 * websites', the one for other apps, the comparison of two versions) asks what
 * was chosen, and the Block callout page writes it.
 *
 * The main idea. Obsidian and the theme round the corners and place the text by
 * themselves, and Obsidian 1.16 changed both. So "nothing chosen" is a state of
 * its own, in which Callout Studio writes no rule, and it is not the same as
 * choosing the number that happens to be drawn today.
 *
 * How it is saved. Up to 3.3.0 the default value itself was that state: a
 * rounding of 4, an alignment that is off. Those values keep that meaning, so
 * that an update changes nobody's callouts, and `blockStyleChosen` says when one
 * of them is the user's choice after all. Any other value is always a choice.
 */
import { DEFAULT_SETTINGS } from "../constants";
import type { GlobalStyleSettings, PluginSettings } from "../types";
import { mergeBlockStyleChosen } from "./globalStyleMerge";

/** The two groups the choices are saved in. */
export type BlockStyleSettings = Pick<PluginSettings, "globalStyle" | "blockStyleChosen">;

/** What the two come to in a drawn callout, whoever decided. */
export interface BlockLook {
	/** The corner rounding, in px. */
	radius: number;
	/** Whether the text starts under the title, not under the icon. */
	aligned: boolean;
}

/** A callout as Obsidian and the theme draw it, for a page that has neither. */
export interface DrawnBlock extends BlockLook {
	/** The room between its edges and what is in it, in px. */
	padding: { top: number; end: number; bottom: number; start: number };
	/** The line that Obsidian draws around it in the callout's color. No width: there is none. */
	line: { width: number; opacity: number };
}

/** The rounding saved while none was chosen. */
const UNCHOSEN_RADIUS = DEFAULT_SETTINGS.globalStyle.borderRadius;

/** The chosen corner rounding in px, or null while Obsidian and the theme decide. */
export function chosenBlockRadius(settings: BlockStyleSettings): number | null {
	const { borderRadius } = settings.globalStyle;
	return borderRadius !== UNCHOSEN_RADIUS || settings.blockStyleChosen.borderRadius ? borderRadius : null;
}

/** Choose a corner rounding, or give it back to Obsidian and the theme with null. */
export function chooseBlockRadius(settings: BlockStyleSettings, radius: number | null): void {
	settings.globalStyle.borderRadius = radius ?? UNCHOSEN_RADIUS;
	settings.blockStyleChosen.borderRadius = radius === UNCHOSEN_RADIUS;
}

/**
 * Where the text was chosen to start: `true` under the title, `false` under the
 * icon, or null while Obsidian and the theme decide.
 */
export function chosenBlockAlignment(settings: BlockStyleSettings): boolean | null {
	if (settings.globalStyle.alignContentWithTitle) return true;
	return settings.blockStyleChosen.alignContentWithTitle ? false : null;
}

/** Choose where the text starts, or give it back to Obsidian and the theme with null. */
export function chooseBlockAlignment(settings: BlockStyleSettings, aligned: boolean | null): void {
	settings.globalStyle.alignContentWithTitle = aligned === true;
	settings.blockStyleChosen.alignContentWithTitle = aligned === false;
}

/**
 * The look where neither Obsidian nor the theme is there to decide: what was
 * chosen, and otherwise what they draw in the vault (`drawn`).
 */
export function blockLookElsewhere(settings: BlockStyleSettings, drawn: BlockLook): BlockLook {
	return {
		radius: chosenBlockRadius(settings) ?? drawn.radius,
		aligned: chosenBlockAlignment(settings) ?? drawn.aligned,
	};
}

/**
 * The global style as the settings page shows it: a rounding and an alignment
 * nobody chose are left out, whatever is saved in their place. For comparing
 * two setups, of which one may be from before the choices were saved.
 */
export function shownGlobalStyle(settings: Partial<BlockStyleSettings>): Partial<GlobalStyleSettings> | undefined {
	const { globalStyle } = settings;
	if (!globalStyle) return undefined;
	const saved = { globalStyle, blockStyleChosen: mergeBlockStyleChosen(settings.blockStyleChosen) };
	return {
		...globalStyle,
		borderRadius: chosenBlockRadius(saved) ?? undefined,
		alignContentWithTitle: chosenBlockAlignment(saved) ?? undefined,
	};
}
