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
 * - a quote that starts with such a link as a block callout,
 * - and one of GitHub's alerts, which some apps make of `> [!note]` before they
 *   look for a link, as the block callout that it is.
 *
 * It is meant for as many apps as possible, so one file is right for all of them:
 *
 * - It asks for no class of an app, except where an app says that it is light or
 *   dark, because that is not always what the computer says.
 * - Its colours are written in the oldest way there is. A newer one that a browser
 *   engine does not know would leave the callout with no colour at all.
 * - A callout is found where the app puts it, also in a `<span>` of its own or
 *   after the link to the heading itself.
 *
 * The frames come from **Global callout style**, and the sizes are the ones of
 * `styles.css`. What Obsidian and the theme give a block callout by themselves is
 * not written here, because it is not always the same: the caller measured it
 * (`DrawnBlock`), and what the user chose comes before it.
 *
 * Every callout says only its own look, in variables, and the three shapes read
 * them. It says each one every time, also when it has nothing to say: variables
 * are inherited, and a callout may be inside another one.
 *
 * Nothing else of the active theme is in it, as in the website's CSS.
 */
import { svgToDataUri } from "../../icons/svg";
import type { CalloutDefinition, CalloutRenderRole, GlobalStyleSettings, PluginSettings } from "../../types";
import { blockLookElsewhere, type DrawnBlock } from "../../utils/blockStyleChoice";
import { activeMetadataColorEntries } from "../../utils/calloutMetadata";
import { calloutTokenLabel } from "../../utils/calloutId";
import { cssAttrValue } from "../../utils/calloutSelector";
import { hexToRgbString } from "../../utils/colorUtils";
import { isRtlText } from "../../utils/textDirection";
import { iconTransform, isDefaultIconAdjust, resolveIconAdjust } from "../../utils/iconAdjust";
import { bgColorFor, bgImageFor, titleSweepFor } from "../css/backgroundProps";
import { iconAspect } from "../css/iconBox";
import { metadataDefinition } from "../css/metadataColorCSS";
import { roleBorderProps } from "../css/roleFrameCSS";
import { hasAuthoredText, type WebBlockArtwork } from "../css/webBlockCSS";
import { ANY_CALLOUT, inColor, NAMED_RTL, oneCallout, usedAs } from "./anchor";

const rule = (selector: string, props: readonly string[]): string => `${selector} {\n${props.join("\n")}\n}`;

const em = (size: number): string => `${Number(size.toFixed(3))}em`;

/** In a quote Obsidian draws `> ## [!tip]` as an inline callout, so a heading there is not one of these. */
const HEADING = ":is(h1, h2, h3, h4, h5, h6):not(blockquote *)";

/** A colour that lets what is behind it through. */
const rgba = (color: string, alpha: number): string => `rgba(${hexToRgbString(color)}, ${Number(alpha.toFixed(3))})`;

/**
 * The two places where a heading or a paragraph starts with `link`: right in it,
 * or in a `<span>`, which some apps put around every piece of a line. In a heading
 * the link to the heading itself may come before it.
 */
const atStart = (link: string, parent = ""): string => {
	const first = ':is(:first-child, [class*="anchor"]:first-child + *)';
	return `${parent}> ${link}${first}, ${parent}> span:first-child > ${link}:first-child`;
};

/** A heading, and a quote, that starts with `link`. */
const barOf = (link: string): string => `${HEADING}:has(${atStart(link)})`;
const boxOf = (link: string): string => `blockquote:has(${atStart(link, "> p:first-child ")})`;

/** One of GitHub's alerts, by the names that GitHub gave the parts of it. */
const ALERT = ".markdown-alert";
const ALERT_TITLE = `${ALERT}-title`;
const ALERTS = ["note", "tip", "important", "warning", "caution"];
const alertOf = (word: string): string => `${ALERT}-${word}`;

/**
 * A callout in any of its shapes. In an `:is()`, because a browser that does not
 * know `:has()` leaves only that part of it out, and not the whole rule.
 */
const shapesOf = (link: string, alerts: readonly string[] = []): string =>
	`:is(${[link, barOf(link), boxOf(link), ...alerts].join(", ")})`;

const LINK = `a[title]${ANY_CALLOUT}`;
const BAR_LINK = LINK + usedAs("heading");
const BOX_LINK = LINK + usedAs("block");
const BAR = barOf(BAR_LINK);
const BOX = boxOf(BOX_LINK);
const ANY_BOX = `:is(${BOX}, ${ALERT})`;

/** The link that a bar and a box start with; `which`, only some of them. */
const inBar = (which = ""): string => `:is(${atStart(BAR_LINK + which, `${BAR} `)})`;
const inBox = (which = ""): string => `:is(${atStart(BOX_LINK + which, `${BOX} > p:first-child `)})`;
const FRONT = `:is(${inBar()}, ${inBox()})`;
const titledAs = (use: "heading" | "block"): string => `:not(${usedAs(`${use}-name`)})`;
const TITLED = `:is(${inBar(titledAs("heading"))}, ${inBox(titledAs("block"))})`;

/** An app that says it is light or dark: VS Code, JupyterLab, and the ones that do it as many websites do. */
const LIGHT_APP = ':is(.vscode-light, .vscode-high-contrast-light, [data-theme="light"], [data-jp-theme-light="true"])';
const DARK_APP =
	':is(.vscode-dark, .vscode-high-contrast:not(.vscode-high-contrast-light), [data-theme="dark"], [data-jp-theme-light="false"])';

/** Of the colours that a callout has for light and for dark, the ones that are in use. */
const LIGHT = [
	"  --cs-accent: var(--cs-accent-light);",
	"  --cs-back: var(--cs-back-light);",
	"  --cs-text: var(--cs-text-light);",
	"  --cs-sweep: var(--cs-sweep-light);",
];
const DARK = [
	"  --cs-accent: var(--cs-accent-dark);",
	"  --cs-back: var(--cs-back-dark);",
	"  --cs-text: var(--cs-text-dark);",
	"  --cs-sweep: var(--cs-sweep-dark);",
];

/** Between the icon of a block callout and its title. In the size of the icon, as the icon's own width. */
const ICON_GAP = 0.5;

/**
 * **Align content with title**: everything after the title starts where the title's
 * text does, past the icon. The room for the icon is on both sides, because a title
 * in Hebrew or Arabic has it on the right.
 */
function alignRules(iconSize: number, { start, end }: DrawnBlock["padding"]): string[] {
	const icon = `${Number(iconSize.toFixed(3))} * var(--cs-icon-room)`;
	return [
		rule(ANY_BOX, [`  padding-inline: calc(${start}px + ${icon}) calc(${end}px + ${icon});`]),
		rule(`${BOX} > p:first-child`, [`  text-indent: calc(-1 * ${icon});`]),
		// Inherited, and a key such as <kbd> is a block of its own in some apps.
		rule(`${BOX} > p:first-child :not(${LINK})`, ["  text-indent: 0;"]),
		rule(`${ANY_BOX} > ${ALERT_TITLE}`, [`  margin-inline-start: calc(-1 * ${icon});`]),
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
	const auto = `p[dir="auto"]:has(${atStart(LINK + NAMED_RTL)})`;
	return [
		rule(`:is(${inBar(inBarName)}, ${inBox(inBoxName)})`, ["  direction: rtl;"]),
		// At the end, where it counts only if the heading has no letter of its own.
		rule(`${barOf(LINK + inBarName)}::after`, [mark]),
		// At the start, because each line of a box has its own direction. VS Code marks a line with the same `::before`.
		rule(`${BOX} > p:first-child:has(${atStart(LINK + inBoxName)})::before`, ["  all: unset;", mark]),
		rule(auto, ["  text-align: start;", "  unicode-bidi: plaintext;"]),
		rule(`${auto}::after`, [mark]),
	];
}

const borderOf = (frame: Parameters<typeof roleBorderProps>[0]): string[] =>
	roleBorderProps(frame, "rgba(var(--cs-accent), 0.45)");

/** Also on paper. */
const KEEP_COLORS = ["  -webkit-print-color-adjust: exact;", "  print-color-adjust: exact;"];

/** The app's own text is moved out of sight, and what the sheet draws before and after it stays. */
const OWN_TEXT_OUT = [
	"  align-items: center;",
	"  overflow: hidden;",
	// Where a browser can, with room for an icon that the user moved, by 10px at most.
	"  overflow: clip;",
	"  overflow-clip-margin: 10px;",
	"  text-indent: -99em;",
	"  white-space: nowrap;",
];

/** The border of a box: the one that the user added, and otherwise the thin line that Obsidian draws. */
function boxBorder(gs: GlobalStyleSettings, { width, opacity }: DrawnBlock["line"]): string[] {
	const own = borderOf(gs);
	if (own.length > 0 || width === 0) return own;
	return [`  border: ${width}px solid rgba(var(--cs-accent), calc(${opacity} * var(--cs-line)));`];
}

/** What a callout looks like in its three shapes, whichever callout it is. */
function shapeRules(settings: PluginSettings, drawn: DrawnBlock): string[] {
	const gs = settings.globalStyle;
	const { heading, inline } = gs;
	const { padding, line } = drawn;
	const { radius, aligned } = blockLookElsewhere(settings, drawn);
	// The size of a box is the size of its content, so the title is measured in it.
	const title = gs.titleScale / gs.contentScale;
	const tint = (alpha: number): string => `  background: var(--cs-back, rgba(var(--cs-accent), ${alpha}));`;
	const any = shapesOf(`a${ANY_CALLOUT}`, [ALERT]);
	return [
		"/* Light and dark. */",
		rule(any, LIGHT),
		`@media (prefers-color-scheme: dark) {\n${rule(any, DARK)}\n}`,
		rule(`${LIGHT_APP} ${any}`, LIGHT),
		rule(`${DARK_APP} ${any}`, DARK),

		"/* A callout in a line of text. Its own text, `!tip`, is moved out of sight. */",
		rule(LINK, [
			"  display: inline-flex;",
			...OWN_TEXT_OUT,
			"  position: relative;",
			`  top: ${em(-0.1 / inline.fontScale)};`,
			"  vertical-align: middle;",
			"  padding: 0.05em 0.5em;",
			"  border: 0;",
			...borderOf(inline),
			`  border-radius: ${inline.borderRadius === 16 ? "1em" : `${inline.borderRadius}px`};`,
			tint(0.12),
			"  color: rgb(var(--cs-accent));",
			`  font-size: ${em(0.9 * inline.fontScale)};`,
			"  font-weight: 500;",
			"  line-height: 1.4;",
			"  text-decoration: none;",
			// From the start, also in a column that is aligned to the end.
			"  text-align: start;",
			"  unicode-bidi: isolate;",
			"  pointer-events: none;",
			...KEEP_COLORS,
		]),
		rule(`:is(${LINK}, ${ALERT_TITLE})::before`, [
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
		rule(`:is(${LINK}, ${ALERT_TITLE})::after`, [
			"  content: var(--cs-name, attr(title));",
			"  text-indent: 0;",
			"  background: var(--cs-sweep, none);",
			"  -webkit-background-clip: text;",
			"  background-clip: text;",
			"  -webkit-text-fill-color: var(--cs-name-fill);",
		]),
		// On paper Chromium paints such a gradient over the text, and not through it.
		`@media print {\n${rule(`:is(${LINK}, ${ALERT_TITLE})::after`, ["  background: none;", "  -webkit-text-fill-color: currentcolor;"])}\n}`,

		"/* A heading that starts with a callout. */",
		rule(BAR, [
			`  padding-block: ${heading.paddingTop}em ${heading.paddingBottom}em;`,
			"  padding-inline: 10px 0.45em;",
			"  border: 0;",
			...borderOf(heading),
			`  border-radius: ${heading.borderRadius}px;`,
			tint(0.12),
			"  color: rgb(var(--cs-accent));",
			"  text-align: start;",
			"  unicode-bidi: plaintext;",
			...KEEP_COLORS,
		]),

		"/* A quote that starts with a callout. The first line of its first paragraph is the title. */",
		rule(ANY_BOX, [
			"  margin: 1em 0;",
			`  padding-block: ${padding.top}px ${padding.bottom}px;`,
			`  padding-inline: ${padding.start}px ${padding.end}px;`,
			"  border: 0;",
			...boxBorder(gs, line),
			`  border-radius: ${radius}px;`,
			tint(0.1),
			"  color: var(--cs-text, inherit);",
			`  font-size: ${em(gs.contentScale)};`,
			"  font-style: normal;",
			...KEEP_COLORS,
		]),
		// What some apps do to a quote: italic letters, a colour for each part of it, and a large quotation mark.
		rule(`${ANY_BOX} :is(p, ul, ol, dl, table, tr)`, ["  color: inherit;", "  font-style: inherit;"]),
		// No stronger than the app's own rule, so that VS Code's mark of a line still wins.
		rule(`blockquote:where(:has(${atStart(BOX_LINK, "> p:first-child ")}))::before`, ["  content: none;"]),
		// On paper only the box keeps its colours. Its text may have to be darker than on the screen.
		rule(`:where(${ANY_BOX}) > *`, ["  -webkit-print-color-adjust: economy;", "  print-color-adjust: economy;"]),
		rule(`${ANY_BOX} > :first-child`, ["  margin-top: 0;"]),
		rule(`${ANY_BOX} > :last-child`, ["  margin-bottom: 0;"]),
		rule(`${BOX} > p:first-child`, ["  text-align: start;", "  unicode-bidi: plaintext;"]),
		rule(`${BOX} > p:first-child:not(:has(br))`, ["  white-space: pre-line;"]),
		...(aligned ? alignRules(1 / gs.contentScale, padding) : []),
		rule(`${BOX} > p:first-child::first-line`, [
			"  color: rgb(var(--cs-accent));",
			`  font-size: ${em(title)};`,
			"  font-weight: 600;",
			"  text-align: start;",
			"  unicode-bidi: plaintext;",
		]),
		// Some apps give these a colour of their own.
		rule(`:is(${BAR}, ${BOX} > p:first-child) :is(strong, em)`, ["  color: inherit;"]),

		"/* The title of an alert, without the app's own icon and name. */",
		rule(`${ANY_BOX} > ${ALERT_TITLE}`, [
			"  display: flex;",
			...OWN_TEXT_OUT,
			"  margin-bottom: 0;",
			"  color: rgb(var(--cs-accent));",
			`  font-size: ${em(title)};`,
			"  font-weight: 600;",
			...KEEP_COLORS,
		]),
		rule(`${ANY_BOX} > ${ALERT_TITLE} > *`, ["  display: none;"]),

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
		// Its icon does not grow with the title. After it comes the space that the note has there.
		rule(`:is(${inBox()}, ${ALERT_TITLE})::before`, [
			`  width: calc(var(--cs-icon-room) - ${ICON_GAP}em);`,
			`  margin-inline-end: ${ICON_GAP}em;`,
			`  font-size: ${em(1 / gs.titleScale)};`,
		]),
		rule(`${inBar(titledAs("heading"))}::before`, ["  margin-inline-end: 0.1em;"]),
		rule(`${inBox(titledAs("block"))}::before`, ["  margin-inline-end: 0.25em;"]),
		rule(`${TITLED}::after`, ["  content: none;"]),
		...rtlRules(),
	];
}

/** What is painted behind a callout, or null for the tint that its shape has. */
function backOf(def: CalloutDefinition, mode: "light" | "dark"): string | null {
	if (def.transparentBg) return "transparent";
	const color = bgColorFor(def, mode, rgba);
	const image = bgImageFor(def, mode, rgba)?.image;
	return color && image ? `${image} ${color}` : color;
}

/** The colours of a callout. A dark one that is missing is the light one, as in Obsidian. */
function colorProps(def: CalloutDefinition): string[] {
	const authored = hasAuthoredText(def);
	const back = backOf(def, "light") ?? "initial";
	const text = (authored && def.textColorLight) || "initial";
	const sweep = titleSweepFor(def, "light");
	return [
		`  --cs-accent-light: ${hexToRgbString(def.colorLight)};`,
		`  --cs-accent-dark: ${hexToRgbString(def.colorDark)};`,
		`  --cs-back-light: ${back};`,
		`  --cs-back-dark: ${backOf(def, "dark") ?? back};`,
		`  --cs-text-light: ${text};`,
		`  --cs-text-dark: ${(authored && def.textColorDark) || text};`,
		`  --cs-sweep-light: ${sweep ?? "initial"};`,
		`  --cs-sweep-dark: ${titleSweepFor(def, "dark") ?? sweep ?? "initial"};`,
		`  --cs-line: ${def.transparentBg ? 0 : 1};`,
		`  --cs-name-fill: ${sweep ? "transparent" : "currentcolor"};`,
	];
}

/**
 * The icon of a callout: a stencil in its colour, a picture in the picture's own colours, or an emoji.
 * As in Obsidian, a wide picture is wide only in a block callout, and an emoji takes its own room only
 * in a heading and in a line.
 */
function iconProps(artwork: WebBlockArtwork): string[] {
	// Without an icon there is still the space before the title.
	let [content, paint, mask, width, room] = ["none", "none", "none", "0", 0.25];
	if (artwork.kind === "text") {
		content = `"${cssAttrValue(artwork.text)}"`;
		[width, room] = ["auto", 1 + ICON_GAP];
	} else if (artwork.kind === "mask" || artwork.kind === "image") {
		const drawing = `${svgToDataUri(artwork.svg)} center / contain no-repeat`;
		content = '""';
		[paint, mask] = artwork.kind === "mask" ? ["currentcolor", drawing] : [drawing, "none"];
		[width, room] = ["1em", iconAspect(artwork.picture) + ICON_GAP];
	}
	return [
		`  --cs-icon: ${content};`,
		`  --cs-icon-paint: ${paint};`,
		`  --cs-icon-mask: ${mask};`,
		`  --cs-icon-width: ${width};`,
		`  --cs-icon-room: ${em(room)};`,
	];
}

/**
 * The user's own adjustments of the icon. A heading and a quote start with a
 * link too, so if one of the three shapes is adjusted, each says its own.
 */
function iconRules(def: CalloutDefinition, callout: string, alerts: readonly string[]): string[] {
	const icons: readonly [selector: string, role: CalloutRenderRole][] = [
		[`${LINK}${callout}::before`, "inline"],
		[`${inBar(callout)}::before`, "heading"],
		[
			`:is(${[inBox(callout), ...alerts.map((alert) => `${alert} > ${ALERT_TITLE}`)].join(", ")})::before`,
			"regular",
		],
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
	drawn: DrawnBlock,
	artwork: (def: CalloutDefinition) => WebBlockArtwork,
): string {
	const parts = shapeRules(settings, drawn);
	const look = (callout: string, def: CalloutDefinition, alerts: readonly string[]): string =>
		rule(shapesOf(`a${callout}`, alerts), [...colorProps(def), ...iconProps(artwork(def))]);

	const fallback = defs.find((def) => def.id === settings.fallbackCalloutId);
	if (fallback) parts.push("/* A callout that is not below. */", look(ANY_CALLOUT, fallback, [ALERT]));

	// An alert says only its word. So the sheet has to know whose it is, and its name.
	const owners = new Map(
		ALERTS.map((word) => [
			word,
			defs.find((def) => def.id === word) ?? defs.find((def) => def.aliases?.includes(word)),
		]),
	);
	for (const [word, def] of owners) {
		const name = calloutTokenLabel(def, word);
		const direction = isRtlText(name) ? ["  direction: rtl;"] : [];
		parts.push(rule(`${alertOf(word)} > ${ALERT_TITLE}`, [`  --cs-name: "${cssAttrValue(name)}";`, ...direction]));
	}

	for (const def of defs) {
		const callout = oneCallout(def.id);
		const alerts = ALERTS.filter((word) => owners.get(word) === def).map(alertOf);
		parts.push(look(callout, def, alerts), ...iconRules(def, callout, alerts));
	}

	for (const entry of activeMetadataColorEntries(settings)) {
		const callout = ANY_CALLOUT + inColor(entry.key);
		parts.push(rule(shapesOf(`a${callout}`), colorProps(metadataDefinition(entry))));
	}
	return parts.join("\n\n");
}
