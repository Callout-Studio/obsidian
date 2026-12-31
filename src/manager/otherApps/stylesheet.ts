/**
 * manager/otherApps/stylesheet.ts — one stylesheet that draws the user's
 * callouts in any app that shows Markdown and takes CSS.
 *
 * It is not the CSS snippet (`cssSnippetExport.ts`) and not the website's CSS
 * (`css/webBlockCSS.ts`). Those style the element that Obsidian or a website
 * builds for a callout. Another app builds none: it has a heading, a quote and a
 * link, and `anchor.ts` says how `[!tip]` becomes a link. So this sheet draws
 *
 * - the link itself as an inline callout,
 * - a heading that starts with such a link as a heading callout,
 * - a quote that starts with such a link as a block callout.
 *
 * It asks for no class of an app, so one file is right for all of them. Only
 * VS Code is named, because its light and dark themes are not the computer's, and
 * the link to the heading itself, which has `anchor` in its class in many apps.
 *
 * The frames come from **Global callout style**, and the sizes are the ones of
 * `styles.css` and of Obsidian's own callout before 1.16, as everywhere in this
 * plugin that Obsidian does not draw the callout (`theme/themeCalloutStrip.ts`).
 *
 * Every callout says only its own look, in variables, and the three shapes read
 * them. It says each one every time, also when it has nothing to say: variables
 * are inherited, and a callout may be inside another one.
 *
 * Like the website's CSS it reads nothing of the active theme, which the other
 * app does not have. But a website has a callout of its own, and another app has
 * none. So a corner rounding and an alignment that the user did not choose are
 * told to this sheet as Obsidian and the theme draw them (`BlockLook`).
 */
import { svgToDataUri } from "../../icons/svg";
import type { CalloutDefinition, CalloutRenderRole, GlobalStyleSettings, PluginSettings } from "../../types";
import { blockLookElsewhere, type BlockLook } from "../../utils/blockStyleChoice";
import { activeMetadataColorEntries } from "../../utils/calloutMetadata";
import { cssAttrValue } from "../../utils/calloutSelector";
import { iconTransform, isDefaultIconAdjust, resolveIconAdjust } from "../../utils/iconAdjust";
import { bgColorFor, bgImageFor } from "../css/backgroundProps";
import { iconAspect } from "../css/iconBox";
import { metadataDefinition } from "../css/metadataColorCSS";
import { roleBorderProps } from "../css/roleFrameCSS";
import { hasAuthoredText, type WebBlockArtwork } from "../css/webBlockCSS";
import { ANY_CALLOUT, inColor, NAMED_RTL, oneCallout, usedAs } from "./anchor";

const rule = (selector: string, props: readonly string[]): string => `${selector} {\n${props.join("\n")}\n}`;

const em = (size: number): string => `${Number(size.toFixed(3))}em`;

/** In a quote Obsidian draws `> ## [!tip]` as an inline callout, so a heading there is not one of these. */
const HEADING = ":is(h1, h2, h3, h4, h5, h6):not(blockquote *)";

/** First in its heading, or right after the link to the heading itself, which some apps put there. */
const FIRST = ':is(:first-child, [class*="anchor"]:first-child + *)';

/** A heading, and a quote, that starts with `link`. */
const barOf = (link: string): string => `${HEADING}:has(> ${link}${FIRST})`;
const boxOf = (link: string): string => `blockquote:has(> p:first-child > ${link}:first-child)`;

/**
 * A callout in any of its three shapes. In an `:is()`, because a browser that
 * does not know `:has()` leaves only that part of it out, and not the whole rule.
 */
const shapesOf = (link: string): string => `:is(${link}, ${barOf(link)}, ${boxOf(link)})`;

const LINK = `a[title]${ANY_CALLOUT}`;
const BAR_LINK = LINK + usedAs("heading");
const BOX_LINK = LINK + usedAs("block");
const BAR = barOf(BAR_LINK);
const BOX = boxOf(BOX_LINK);

/** The link that a bar and a box start with; `which`, only some of them. */
const inBar = (which = ""): string => `${BAR} > ${BAR_LINK}${which}${FIRST}`;
const inBox = (which = ""): string => `${BOX} > p:first-child > ${BOX_LINK}${which}:first-child`;
const FRONT = `:is(${inBar()}, ${inBox()})`;
const TITLED = `:is(${inBar(`:not(${usedAs("heading-name")})`)}, ${inBox(`:not(${usedAs("block-name")})`)})`;

/** Of the colours that a callout has for light and for dark, the ones that are in use. */
const LIGHT = [
	"  --cs-accent: var(--cs-accent-light);",
	"  --cs-back: var(--cs-back-light);",
	"  --cs-text: var(--cs-text-light);",
];
const DARK = [
	"  --cs-accent: var(--cs-accent-dark);",
	"  --cs-back: var(--cs-back-dark);",
	"  --cs-text: var(--cs-text-dark);",
];

/**
 * **Align content with title**: everything after the title starts where the title's
 * text does, past the icon. The room for the icon is on both sides, because a title
 * in Hebrew or Arabic has it on the right.
 */
function alignRules(title: number): string[] {
	const icon = `${Number(title.toFixed(3))} * (var(--cs-icon-width) + 0.35em)`;
	return [
		rule(BOX, [`  padding-inline: calc(24px + ${icon}) calc(12px + ${icon});`]),
		rule(`${BOX} > p:first-child`, [`  text-indent: calc(-1 * ${icon});`]),
		// Inherited, and a key such as <kbd> is a block of its own in some apps.
		rule(`${BOX} > p:first-child > :not(${LINK})`, ["  text-indent: 0;"]),
	];
}

/**
 * A name in Hebrew or Arabic at the start of a line. To the line around it, a callout
 * is one piece without letters, so a line with no other letters would be put on the
 * left. An invisible mark that has a direction puts it on the right.
 */
function rtlRules(): string[] {
	const mark = '  content: "\\200f";';
	const inBarName = usedAs("heading-name") + NAMED_RTL;
	const inBoxName = usedAs("block-name") + NAMED_RTL;
	// Some apps give a paragraph `dir="auto"`, which goes by the hidden `!word`.
	const auto = `p[dir="auto"]:has(> ${LINK}${NAMED_RTL}:first-child)`;
	return [
		rule(`:is(${inBar(inBarName)}, ${inBox(inBoxName)})`, ["  direction: rtl;"]),
		// At the end, where it counts only if the heading has no letter of its own.
		rule(`${barOf(LINK + inBarName)}::after`, [mark]),
		// At the start, because each line of a box has its own direction. VS Code marks a line with the same `::before`.
		rule(`${BOX} > p:first-child:has(> ${LINK}${inBoxName}:first-child)::before`, ["  all: unset;", mark]),
		rule(auto, ["  text-align: start;", "  unicode-bidi: plaintext;"]),
		rule(`${auto}::after`, [mark]),
	];
}

/** What a callout looks like in its three shapes, whichever callout it is. */
function shapeRules(gs: GlobalStyleSettings, block: BlockLook): string[] {
	const { heading, inline } = gs;
	// The size of a box is the size of its content, so the title is measured in it.
	const title = gs.titleScale / gs.contentScale;
	const tint = (percent: number): string =>
		`  background: var(--cs-back, color-mix(in oklch, var(--cs-accent) ${percent}%, transparent));`;
	const any = shapesOf(`a${ANY_CALLOUT}`);
	return [
		"/* Light and dark. */",
		rule(any, LIGHT),
		`@media (prefers-color-scheme: dark) {\n${rule(any, DARK)}\n}`,
		rule(`:is(.vscode-light, .vscode-high-contrast-light) ${any}`, LIGHT),
		rule(`:is(.vscode-dark, .vscode-high-contrast:not(.vscode-high-contrast-light)) ${any}`, DARK),

		"/* A callout in a line of text. Its own text, `!tip`, is moved out of sight. */",
		rule(LINK, [
			"  display: inline-flex;",
			"  align-items: center;",
			"  overflow: hidden;",
			// Where a browser can, with room for an icon that the user moved, by 10px at most.
			"  overflow: clip;",
			"  overflow-clip-margin: 10px;",
			"  position: relative;",
			`  top: ${em(-0.1 / inline.fontScale)};`,
			"  vertical-align: middle;",
			"  padding: 0.05em 0.5em;",
			"  border: 0;",
			...roleBorderProps(inline),
			`  border-radius: ${inline.borderRadius === 16 ? "1em" : `${inline.borderRadius}px`};`,
			tint(12),
			"  color: var(--cs-accent);",
			`  font-size: ${em(0.9 * inline.fontScale)};`,
			"  font-weight: 500;",
			"  line-height: 1.4;",
			"  text-decoration: none;",
			// From the start, also in a column that is aligned to the end.
			"  text-align: start;",
			"  text-indent: -99em;",
			"  white-space: nowrap;",
			"  unicode-bidi: isolate;",
			"  pointer-events: none;",
			"  -webkit-print-color-adjust: exact;",
			"  print-color-adjust: exact;",
		]),
		rule(`${LINK}::before`, [
			"  content: var(--cs-icon);",
			"  flex: none;",
			"  width: var(--cs-icon-width);",
			"  height: 1em;",
			"  margin-inline-end: 0.3em;",
			"  background: var(--cs-icon-paint);",
			"  -webkit-mask: var(--cs-icon-mask);",
			"  mask: var(--cs-icon-mask);",
			"  font-weight: normal;",
			"  line-height: 1;",
			"  text-indent: 0;",
		]),
		rule(`${LINK}::after`, ["  content: attr(title);", "  text-indent: 0;"]),

		"/* A heading that starts with a callout. */",
		rule(BAR, [
			`  padding-block: ${heading.paddingTop}em ${heading.paddingBottom}em;`,
			"  padding-inline: 10px 0.45em;",
			"  border: 0;",
			...roleBorderProps(heading),
			`  border-radius: ${heading.borderRadius}px;`,
			tint(12),
			"  color: var(--cs-accent);",
			"  text-align: start;",
			"  unicode-bidi: plaintext;",
			"  -webkit-print-color-adjust: exact;",
			"  print-color-adjust: exact;",
		]),

		"/* A quote that starts with a callout. The first line of its first paragraph is the title. */",
		rule(BOX, [
			"  margin: 1em 0;",
			"  padding: 12px;",
			"  padding-inline-start: 24px;",
			"  border: 0;",
			...roleBorderProps(gs),
			`  border-radius: ${block.radius}px;`,
			tint(10),
			"  color: var(--cs-text, inherit);",
			`  font-size: ${em(gs.contentScale)};`,
			"  font-style: normal;",
			"  -webkit-print-color-adjust: exact;",
			"  print-color-adjust: exact;",
		]),
		// What some apps do to a quote: italic letters, and a large quotation mark before it.
		rule(`${BOX} p`, ["  font-style: inherit;"]),
		// No stronger than the app's own rule, so that VS Code's mark of a line still wins.
		rule(`blockquote:where(:has(> p:first-child > ${BOX_LINK}:first-child))::before`, ["  content: none;"]),
		// On paper only the box keeps its colours. Its text may have to be darker than on the screen.
		rule(`:where(${BOX}) > *`, ["  -webkit-print-color-adjust: economy;", "  print-color-adjust: economy;"]),
		rule(`${BOX} > :first-child`, ["  margin-top: 0;"]),
		rule(`${BOX} > :last-child`, ["  margin-bottom: 0;"]),
		rule(`${BOX} > p:first-child`, ["  text-align: start;", "  unicode-bidi: plaintext;"]),
		rule(`${BOX} > p:first-child:not(:has(br))`, ["  white-space: pre-line;"]),
		...(block.aligned ? alignRules(title) : []),
		rule(`${BOX} > p:first-child::first-line`, [
			"  color: var(--cs-accent);",
			`  font-size: ${em(title)};`,
			"  font-weight: 600;",
			"  text-align: start;",
			"  unicode-bidi: plaintext;",
		]),
		// Some apps give these a colour of their own.
		rule(`:is(${BAR}, ${BOX} > p:first-child) :is(strong, em)`, ["  color: inherit;"]),

		"/* The callout that they start with is only an icon, and its name where the note gives no title. */",
		rule(FRONT, [
			"  box-sizing: border-box;",
			"  max-width: calc(100% + 1em);",
			"  margin: -0.5em;",
			"  padding: 0.5em;",
			"  border: 0;",
			"  background: none;",
			"  font-size: 1em;",
			"  font-weight: inherit;",
			"  line-height: 1;",
		]),
		rule(`${FRONT}::after`, ["  white-space: normal;"]),
		rule(inBox(), [`  font-size: ${em(title)};`, "  font-weight: 600;"]),
		rule(`${TITLED}::before`, ["  margin-inline-end: 0.1em;"]),
		rule(`${TITLED}::after`, ["  content: none;"]),
		...rtlRules(),
	];
}

/** What is painted behind a callout, or null for the tint that its shape has. */
function backOf(def: CalloutDefinition, mode: "light" | "dark"): string | null {
	if (def.transparentBg) return "transparent";
	const color = bgColorFor(def, mode);
	const image = bgImageFor(def, mode)?.image;
	return color && image ? `${image} ${color}` : color;
}

/** The colours of a callout. A dark one that is missing is the light one, as in Obsidian. */
function colorProps(def: CalloutDefinition): string[] {
	const authored = hasAuthoredText(def);
	const back = backOf(def, "light") ?? "initial";
	const text = (authored && def.textColorLight) || "initial";
	return [
		`  --cs-accent-light: ${def.colorLight};`,
		`  --cs-accent-dark: ${def.colorDark};`,
		`  --cs-back-light: ${back};`,
		`  --cs-back-dark: ${backOf(def, "dark") ?? back};`,
		`  --cs-text-light: ${text};`,
		`  --cs-text-dark: ${(authored && def.textColorDark) || text};`,
	];
}

/** The icon of a callout: a stencil in its colour, a picture in the picture's own colours, or a letter. */
function iconProps(artwork: WebBlockArtwork): string[] {
	let [content, paint, mask, width] = ["none", "none", "none", 0];
	if (artwork.kind === "text") {
		content = `"${cssAttrValue(artwork.text)}"`;
		// About what an emoji takes, in the fonts of all systems.
		width = 1.25;
	} else if (artwork.kind === "mask" || artwork.kind === "image") {
		const drawing = `${svgToDataUri(artwork.svg)} center / contain no-repeat`;
		content = '""';
		[paint, mask] = artwork.kind === "mask" ? ["currentcolor", drawing] : [drawing, "none"];
		width = iconAspect(artwork.picture);
	}
	return [
		`  --cs-icon: ${content};`,
		`  --cs-icon-paint: ${paint};`,
		`  --cs-icon-mask: ${mask};`,
		`  --cs-icon-width: ${em(width)};`,
	];
}

/**
 * The user's own adjustments of the icon. A heading and a quote start with a
 * link too, so if one of the three shapes is adjusted, each says its own.
 */
function iconRules(def: CalloutDefinition, callout: string): string[] {
	const icons: readonly [selector: string, role: CalloutRenderRole][] = [
		[`${LINK}${callout}::before`, "inline"],
		[`${inBar(callout)}::before`, "heading"],
		[`${inBox(callout)}::before`, "regular"],
	];
	if (icons.every(([, role]) => isDefaultIconAdjust(resolveIconAdjust(def, role)))) return [];
	return icons.map(([selector, role]) =>
		rule(selector, [`  transform: ${iconTransform(resolveIconAdjust(def, role)) || "none"};`]),
	);
}

/**
 * The stylesheet, without a word about what it is; see `save.ts`.
 *
 * The first look is for a callout that this sheet does not know, because it is
 * newer than the sheet or because nobody defined it: Obsidian draws it as the
 * fallback callout. Every known one comes after it and says otherwise.
 */
export function otherAppsStylesheet(
	defs: readonly CalloutDefinition[],
	settings: PluginSettings,
	drawn: BlockLook,
	artwork: (def: CalloutDefinition) => WebBlockArtwork,
): string {
	const parts = shapeRules(settings.globalStyle, blockLookElsewhere(settings, drawn));
	const look = (callout: string, def: CalloutDefinition): string =>
		rule(shapesOf(`a${callout}`), [...colorProps(def), ...iconProps(artwork(def))]);

	const fallback = defs.find((def) => def.id === settings.fallbackCalloutId);
	if (fallback) parts.push("/* A callout that is not below. */", look(ANY_CALLOUT, fallback));

	for (const def of defs) {
		const callout = oneCallout(def.id);
		parts.push(look(callout, def), ...iconRules(def, callout));
	}

	for (const entry of activeMetadataColorEntries(settings)) {
		const callout = ANY_CALLOUT + inColor(entry.key);
		parts.push(rule(shapesOf(`a${callout}`), colorProps(metadataDefinition(entry))));
	}
	return parts.join("\n\n");
}
