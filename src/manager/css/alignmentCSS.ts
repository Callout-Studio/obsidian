/**
 * manager/css/alignmentCSS.ts — where the text of a block callout starts: under
 * its title, or under its icon.
 *
 * Who uses it. The vault's stylesheet (`CSSInjector`) and the websites' one
 * (`webBlockCSS.ts`).
 *
 * The main idea. The user can choose either with **Align content with title**,
 * and then the rules here put the text there in every version of Obsidian and
 * under every theme. Until the user does, the place is Obsidian's and the
 * theme's ({@link obsidianAlignsText}), and only a callout whose title starts
 * somewhere else needs help ({@link ownIndentCSS}).
 *
 * The caller supplies only Studio-owned selectors. These strong geometry rules
 * must not reach unknown ids or callouts handed to the active theme.
 */
import { requireApiVersion } from "obsidian";
import type { UserImageIcon } from "../../types";
import { wideIconBox } from "./iconBox";

/**
 * Whether Obsidian itself starts a callout's text under the title. It does from
 * 1.16, which also widened the gap after the icon from 4px to the 8px that the
 * text is indented by. Up to 1.15 the text starts under the icon.
 */
export function obsidianAlignsText(): boolean {
	return requireApiVersion("1.16.0");
}

/**
 * No indent at all: the text starts where the callout's own padding ends. Some themes
 * (AnuPpuccin) give the callout none and pad its title and its content instead, through
 * Obsidian's variables, and there it starts under the title's edge. Obsidian's own `0` has
 * no unit, and a padding of several values is no length, so then this is no value and the
 * padding is 0.
 */
export const NO_INDENT = "max(0px, var(--callout-content-padding, 0px))";

interface BlockAlignmentRules {
	/** Registrations, root lengths, and the icon's own box and trailing margin. */
	iconRules: string[];
	/** Title gap and matching content indent, placed after content scaling. */
	contentRules: string[];
}

/**
 * The rules for what the user chose: `true` for under the title, `false` for
 * under the icon, null for neither.
 *
 * `important` is on for a vault, where a theme's own callout rules have to be
 * outweighed, and off for a published site (`webBlockCSS.ts`), where the
 * site's owner must stay able to restyle a callout with an ordinary rule.
 */
export function blockAlignmentCSS(
	calloutSelectors: readonly string[],
	aligned: boolean | null,
	important = true,
): BlockAlignmentRules {
	if (calloutSelectors.length === 0) return { iconRules: [], contentRules: [] };

	const imp = important ? " !important" : "";
	const selectorsFor = (tail: string): string => calloutSelectors.map((selector) => `${selector}${tail}`).join(",\n");
	const iconSelectors = selectorsFor(" > .callout-title > .callout-icon");

	if (aligned !== true) {
		// Obsidian's gap of 4px is tight beside its regular icon, which is larger
		// than the plugin's heading and inline icons, so a trailing margin tops it
		// up without changing the separate gap before the fold chevron. The wider
		// gap needs nothing, and Obsidian indents the text by exactly that gap.
		// Emitted either way: a CSS snippet can tune it.
		const extraGap = obsidianAlignsText() ? "0px" : "0.15em";
		return {
			iconRules: [`${iconSelectors} {\n  margin-inline-end: var(--cs-regular-icon-gap, ${extraGap})${imp};\n}`],
			contentRules:
				aligned === false
					? [`${selectorsFor(" > .callout-content")} {\n  padding-inline-start: 0${imp};\n}`]
					: [],
		};
	}

	return {
		iconRules: [
			// Registered inherited lengths resolve em values on the callout root,
			// before a separately scaled .callout-content receives them. Emitted
			// with the rules that read them.
			...["--cs-align-icon-inline-size", "--cs-align-icon-gap", "--cs-align-title-gap"].map(
				(name) =>
					`@property ${name} {\n` +
					`  syntax: "<length>";\n` +
					`  inherits: true;\n` +
					`  initial-value: 0px;\n` +
					`}`,
			),
			`${selectorsFor("")} {\n` +
				`  --cs-align-icon-inline-size: var(--icon-size, 1.2em)${imp};\n` +
				`  --cs-align-icon-gap: var(--cs-regular-icon-gap, 0.15em)${imp};\n` +
				`  --cs-align-title-gap: var(--size-4-1, 4px)${imp};\n` +
				`}`,
			`${iconSelectors} {\n` +
				`  margin-inline-end: var(--cs-align-icon-gap)${imp};\n` +
				`  inline-size: var(--cs-align-icon-inline-size)${imp};\n` +
				`}`,
		],
		// The title text starts after the icon box, its logical trailing margin,
		// and the flex gap. Use those same lengths for the content's inline-start
		// padding. Explicit column-gap keeps a theme's direct gap override from
		// moving the title without moving the content; logical sides cover RTL.
		contentRules: [
			`${selectorsFor(" > .callout-title")} {\n  column-gap: var(--cs-align-title-gap)${imp};\n}`,
			`${selectorsFor(" > .callout-content")} {\n` +
				`  padding-inline-start: calc(var(--cs-align-icon-inline-size) + var(--cs-align-icon-gap) + var(--cs-align-title-gap))${imp};\n` +
				`}`,
		],
	};
}

/**
 * A callout's own indent, for while the place of the text is Obsidian's.
 * Obsidian indents every text by the width of a square icon, so nothing is
 * needed for an icon that is one: this is for a callout that has no icon
 * (`hidesIcon`), or a `picture` of another width.
 *
 * Said in Obsidian's own variable, which only its own rule reads. So nothing
 * moves where Obsidian does not indent, nor under a theme that gives the text
 * a padding of its own.
 *
 * `--cs-regular-icon-size` is there where only the icon box has a size of its own
 * (`themeCalloutStrip.ts`), which the text beside it cannot read.
 *
 * Obsidian's variable is inherited, so a callout inside this one is given back what
 * reached this one (`--cs-indent-around`). That is also how a picture's callout
 * follows a theme that sets the variable, say to start every text under the
 * icon.
 */
export function ownIndentCSS(
	calloutSelectors: readonly string[],
	hidesIcon: boolean,
	picture: UserImageIcon | undefined,
): string[] {
	const wideIcon = wideIconBox(picture, "var(--cs-regular-icon-size, var(--icon-size, 1.2em))");
	if (!hidesIcon && !wideIcon) return [];
	const selectorsFor = (tail: string): string => calloutSelectors.map((selector) => `${selector}${tail}`).join(",\n");
	const indent = hidesIcon ? NO_INDENT : `var(--cs-indent-around, calc(${wideIcon} + var(--size-4-2, 8px)))`;
	return [
		`${selectorsFor("")} {\n  --cs-indent-around: var(--callout-content-indent);\n}`,
		`${selectorsFor(" > .callout-content")} {\n` +
			`  --cs-indent-inside: var(--cs-indent-around);\n` +
			`  --callout-content-indent: ${indent};\n` +
			`}`,
		`:where(${selectorsFor(" > .callout-content .callout")}) {\n` +
			`  --callout-content-indent: var(--cs-indent-inside);\n` +
			`}`,
	];
}
