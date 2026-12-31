/**
 * manager/css/layoutWordsCSS.ts — how a callout is laid out by its own metadata:
 * `hide-title`, `hide-icon` and `end-icon` (`utils/metadataLayout.ts`).
 *
 * Who uses it. The vault's stylesheet (`CSSInjector.generateLayoutCSS`) and both
 * halves of the websites' one.
 *
 * ## Pure CSS, like the colours
 *
 * Every rule is keyed on `data-callout-metadata`, for the reasons told in
 * `metadataColorCSS.ts`, and a word is found the same way there and here. None names a
 * callout, so the words also work on a type nobody defined and on a block callout that
 * the theme draws. Each is one class heavier than what a definition says about the same
 * part.
 *
 * ## What each word does
 *
 * |                       | block                       | heading              | inline         |
 * | --------------------- | --------------------------- | -------------------- | -------------- |
 * | `hide-title`          | the icon beside the content | a bar with the icon  | the icon       |
 * | `hide-icon`           | the title, no icon          | the title, no icon   | the text       |
 * | `end-icon`            | the icon after the title    | at the bar's far end | after the text |
 * | `hide-title hide-icon`| the content alone           | as `hide-icon`       | as `hide-icon` |
 * | `hide-title end-icon` | the icon after the content  | the icon at the end  | the icon       |
 *
 * A heading and an inline callout always keep one of the two. With no icon, whether by
 * the word or by the callout's own setting, the name stays: an empty mark would say
 * nothing, and could not be pointed at.
 *
 * A title is hidden from the eye alone ({@link unseen}): a screen reader still says it,
 * and `ui/hiddenTitleTooltip.ts` shows it over the icon.
 *
 * ## The first line of the content, as the title of a closed callout
 *
 * A callout that folds has to show something when it is closed. With its title hidden
 * that is the first line of its content, cut with "…". Content that starts with a
 * picture, a table, code or a formula has no such line, so there the callout keeps its
 * title ({@link firstLineConditions}). So does one with no content at all.
 *
 * No `:has()` here is inside another: browsers drop the whole rule for that.
 */
import {
	CSS_CALLOUT_LEAD,
	CSS_CALLOUT_PAYLOAD,
	CSS_FOLD_ARROW,
	CSS_HEADING_LINE,
	CSS_HEADING_TITLE,
	CSS_HEADING_TITLE_GAP,
	CSS_HEADING_TOKEN,
	CSS_INLINE_TOKEN,
	CSS_TOKEN_ICON,
	CSS_TOKEN_NAME,
} from "../../editor/tokenClasses";
import type { LayoutWord } from "../../utils/metadataLayout";
import { NO_INDENT, ownIndentCSS } from "./alignmentCSS";
import { nest, rule } from "./cssText";
import { metadataWordSelector } from "./metadataColorCSS";
import type { WebBlockSite } from "./webBlockCSS";

/** Where the block rules go: the vault, or one of the websites. */
export type LayoutPage = "live" | WebBlockSite;

export interface LayoutBlockCssOptions {
	/** The words that are the plugin's here (`layoutWordsBeside`). */
	words: readonly LayoutWord[];
	/** `.callout` repetitions, as in the sheet's other block rules. */
	weight: number;
	/** `" !important"` in a vault, where a theme has to be outweighed, `""` on a site. */
	important: string;
	/** What was chosen in **Align content with title** (`chosenBlockAlignment`). */
	aligned: boolean | null;
	page: LayoutPage;
}

/** Hidden from the eye, and still there for a screen reader. */
const unseen = (imp = ""): string[] => [
	`  position: absolute${imp};`,
	`  width: 1px${imp};`,
	`  height: 1px${imp};`,
	`  overflow: hidden${imp};`,
	`  clip-path: inset(50%)${imp};`,
	`  white-space: nowrap${imp};`,
];

/** The first thing in the content. A renderer can leave an empty paragraph before it. */
const FIRST = ":is(:first-child:not(:empty), p:empty:first-child + *)";

/** What a first line can be read from, and what in it is no line of text. */
const LINE_OF_TEXT = ":is(p, ul, ol, h1, h2, h3, h4, h5, h6)";
const NO_LINE_OF_TEXT = ":is(img, video, audio, iframe, table, pre, .internal-embed, .math-block)";

/**
 * Which callouts can do without their title: one with content, and, where it folds, one
 * whose content opens with a line of text. Quartz closes a callout by the height of each
 * thing in it, which leaves no first line to show, so there one that folds never can.
 */
function firstLineConditions(page: LayoutPage): string {
	const stays = ":not(.is-collapsible):has(> .callout-content > :not(p:empty))";
	if (page === "quartz") return stays;
	const folds =
		`.is-collapsible:has(> .callout-content > ${LINE_OF_TEXT}${FIRST})` +
		`:not(:has(> .callout-content > ${FIRST} ${NO_LINE_OF_TEXT}))`;
	return `:is(${stays}, ${folds})`;
}

/**
 * The content starts at the callout's edge: nothing of Obsidian's indent is left, nor of
 * the one that **Align content with title** adds. Quartz has only the second.
 */
function noIndent(selector: string, { aligned, important, page }: LayoutBlockCssOptions): string[] {
	const rules = page === "quartz" ? [] : ownIndentCSS([selector], true, undefined);
	if (aligned)
		rules.push(rule(`${selector} > .callout-content`, [`  padding-inline-start: ${NO_INDENT}${important};`]));
	return rules;
}

/** One line of the content. Quartz writes its lines in `rem`. */
const lineHeight = (page: LayoutPage): string => (page === "quartz" ? "1.6rem" : "var(--line-height-normal, 1.5)");

/** `hide-title`, on a callout that can do without it. */
function untitledBlock(options: LayoutBlockCssOptions): string {
	const { important: imp, page } = options;
	const base = `.callout`.repeat(options.weight) + `[data-callout]${metadataWordSelector(["hide-title"])}`;
	const icon = "& > .callout-title > .callout-icon";
	const fold = "& > .callout-title > .callout-fold";
	const content = "& > .callout-content";
	const quartz = page === "quartz";

	const rules = [
		`  display: flex${imp};\n  align-items: flex-start${imp};\n  column-gap: ${quartz ? "5px" : "var(--size-4-2, 8px)"};` +
			// The room above and below is the title's there.
			(quartz ? "\n  padding-block: 1rem;" : ""),
		// The box of the title goes, and what is in it stands beside the content. A
		// press on the icon or the arrow still reaches the title, which folds.
		rule("& > .callout-title", [`  display: contents${imp};`]),
		rule("& > .callout-title > .callout-title-inner", unseen(imp)),
		// Centred on the first line, whose height is the text's and not the title's.
		quartz
			? // The icon has 0.2rem of its own above and below.
				rule(icon, [`  margin-block-start: calc((${lineHeight(page)} - var(--icon-size)) / 2 - 0.2rem);`])
			: rule(`${icon},\n${fold}`, [
					`  line-height: ${lineHeight(page)}${imp};`,
					// An emoji on a site is only as high as itself.
					"  min-height: 1lh;",
					`  margin-inline-end: 0${imp};`,
					// Where a theme pads the content and not the callout, these stand level with it.
					`  padding: var(--callout-content-padding, 0)${imp};`,
				]),
		rule(content, ["  order: 1;", `  flex: 1 1 0${imp};`, `  min-width: 0${imp};`]),
		...noIndent("&", options),
		rule(`${content} > ${FIRST}`, [`  margin-block-start: 0${imp};`]),
		rule(`${content} > :last-child`, [`  margin-block-end: 0${imp};`]),
	];
	if (!quartz) {
		rules.push(
			// The arrow is at the far edge, open and closed.
			rule(fold, ["  order: 2;"]),
			// Obsidian takes the direction of the whole callout from its title. With
			// the title unseen, it is the content's.
			...(["rtl", "ltr"] as const).flatMap((dir) => {
				const other = dir === "rtl" ? "ltr" : "rtl";
				const differs =
					`&:has(> .callout-title > .callout-title-inner:dir(${other}))` +
					`:has(> .callout-content > ${FIRST}:dir(${dir}))`;
				return [
					rule(differs, [`  direction: ${dir}${imp};`]),
					rule(`${differs} > .callout-title`, [`  --direction: ${dir === "rtl" ? -1 : 1}${imp};`]),
				];
			}),
			...firstLineRules(content),
		);
	}
	return nest(`${base}${firstLineConditions(page)}`, rules);
}

/**
 * A closed callout without its title: the first line of its content. Closing hides the
 * content on the element itself, so these are `!important` on a site too. In a PDF all of
 * the content is shown, and Obsidian's own rule for that would take over the callout's
 * `display`.
 */
function firstLineRules(content: string): string[] {
	const closed = content.replace("&", "&.is-collapsed");
	return [
		`@media screen {\n${[
			rule(closed, [
				"  display: -webkit-box !important;",
				"  -webkit-box-orient: vertical;",
				"  -webkit-line-clamp: 1;",
				"  overflow: hidden;",
			]),
			// A list is read as text: no mark, no tick box, and no room for them.
			rule(`${closed} :is(ul, ol)`, ["  padding-inline-start: 0;", "  margin-inline-start: 0;"]),
			rule(`${closed} li`, ["  list-style: none;", "  margin-inline-start: 0;", "  padding-inline-start: 0;"]),
			rule(`${closed} :is(.list-bullet, .list-collapse-indicator, .task-list-item-checkbox)`, [
				"  display: none;",
			]),
		].join("\n\n")}\n}`,
		`@media print {\n${rule(content, ["  display: block !important;"])}\n}`,
	];
}

/**
 * Live Preview's "edit this block" button shows over the callout's far corner, which is
 * where these words put an icon or a fold arrow. It moves over by as many as are there.
 */
function editButtonRules(words: readonly LayoutWord[]): string[] {
	const beside = (callouts: string, room: string): string =>
		rule(`.cm-callout:has(> .markdown-rendered > .callout${callouts}) > .embed-actions`, [
			`  inset-inline-end: ${room};`,
		]);
	const named = (word: LayoutWord): string | null => (words.includes(word) ? metadataWordSelector([word]) : null);
	const hideTitle = named("hide-title");
	const endIcon = named("end-icon");
	return [
		hideTitle ? beside(`.is-collapsible${hideTitle}`, "2em") : "",
		endIcon ? beside(endIcon, "2.5em") : "",
		hideTitle && endIcon ? beside(`.is-collapsible${hideTitle}${endIcon}`, "4em") : "",
	];
}

/** The words on block callouts. */
export function layoutBlockCSS(options: LayoutBlockCssOptions): string {
	const { words, weight, important: imp, page } = options;
	if (words.length === 0) return "";
	const on = (word: LayoutWord): string =>
		`${".callout".repeat(weight)}[data-callout]${metadataWordSelector([word])}`;
	const parts = ["/* Layout words: block callouts */"];
	if (words.includes("hide-icon")) {
		parts.push(
			rule(`${on("hide-icon")} > .callout-title > .callout-icon`, [`  display: none${imp};`]),
			...noIndent(on("hide-icon"), options),
		);
	}
	if (words.includes("end-icon")) {
		parts.push(
			rule(`${on("end-icon")} > .callout-title > .callout-icon`, [
				"  order: 3;",
				`  margin-inline: auto 0${imp};`,
			]),
			...noIndent(on("end-icon"), options),
		);
	}
	if (words.includes("hide-title")) parts.push(untitledBlock(options));
	if (page === "live") parts.push(...editButtonRules(words));
	return parts.filter(Boolean).join("\n\n");
}

const icon = `.${CSS_TOKEN_ICON}`;

/** The inline pill. Its icon is an item of its own, or inside the lead before a `{…}`. */
function pillRules(word: LayoutWord, named: string, hasIcon: string): string {
	const marks = `& .${CSS_CALLOUT_LEAD},\n& > ${icon}`;
	switch (word) {
		case "hide-icon":
			return nest(named, [rule(marks, ["  display: none;"])]);
		case "end-icon":
			return nest(named, [rule(marks, ["  order: 1;"])]);
		case "hide-title":
			return nest(`${named}${hasIcon}`, [
				// The height the text gave.
				"  min-height: 1.5em;",
				rule(`& .${CSS_TOKEN_NAME},\n& .${CSS_CALLOUT_PAYLOAD}`, unseen()),
			]);
	}
}

/** The room above a heading's first line, as `styles.css` reads it. */
const HEADING_PAD_TOP = "var(--cs-heading-pad-top, 0.25em)";

/** The heading's bar. */
function barRules(word: LayoutWord, named: string, hasIcon: string, arrowAfterIcon: string): string {
	const token = `& .${CSS_HEADING_TOKEN}`;
	const noGap = rule(`& .${CSS_HEADING_TITLE_GAP}`, ["  margin-inline-start: 0;"]);
	switch (word) {
		case "hide-icon":
			return nest(named, [
				rule(`${token} ${icon},\n${token}:not(:has(.${CSS_TOKEN_NAME}))`, ["  display: none;"]),
				noGap,
			]);
		case "end-icon":
			return [
				nest(`${named}${hasIcon}`, [
					"  position: relative;\n  padding-inline-end: 1.75em;",
					// As high as the first line, so a title of two lines leaves it there.
					rule(`${token} ${icon}`, [
						"  position: absolute;",
						"  inset-inline-end: 10px;",
						`  top: ${HEADING_PAD_TOP};`,
						"  height: 1lh;",
						"  line-height: inherit;",
						// Centred on that line already, unlike an icon that stands in it.
						"  --cs-heading-icon-offset: 0em;",
					]),
					noGap,
				]),
				arrowAfterIcon,
			].join("\n\n");
		case "hide-title":
			return nest(`${named}${hasIcon}`, [
				// As high as a bar with a title.
				"  box-sizing: border-box;",
				`  min-height: calc(1lh + ${HEADING_PAD_TOP} + var(--cs-heading-pad-bottom, 0.25em));`,
				rule(`${token} .${CSS_TOKEN_NAME},\n& .${CSS_HEADING_TITLE}`, unseen()),
			]);
	}
}

/**
 * The words on heading and inline callouts, the plugin's own elements. The bar's class is
 * repeated to outweigh its inset in `styles.css`, which takes four of them to beat
 * Obsidian's own.
 *
 * `hide-title` stands down wherever no icon is drawn, for either reason.
 */
export function layoutTokenCSS(words: readonly LayoutWord[]): string {
	if (words.length === 0) return "";
	const pill = `.${CSS_INLINE_TOKEN}[data-callout]`;
	const bar = `${`.${CSS_HEADING_LINE}`.repeat(4)}[data-callout]`;
	const named = (word: LayoutWord): string => metadataWordSelector([word]);
	const noHideIcon = words.includes("hide-icon") ? `:not(${named("hide-icon")})` : "";
	const pillHasIcon = `${noHideIcon}:has(${icon})`;
	const barHasIcon = `${noHideIcon}:has(.${CSS_HEADING_TOKEN} ${icon})`;
	// With the title gone as well, the arrow stands beside the icon.
	const arrowAfterIcon = words.includes("hide-title")
		? rule(`${bar}${named("end-icon")}${named("hide-title")}${barHasIcon} .${CSS_FOLD_ARROW}`, [
				"  position: absolute;",
				"  inset-inline-end: calc(10px + 1.45em);",
				`  top: ${HEADING_PAD_TOP};`,
			])
		: "";
	return [
		"/* Layout words: heading and inline callouts */",
		...words.flatMap((word) => [
			pillRules(word, `${pill}${named(word)}`, pillHasIcon),
			barRules(word, `${bar}${named(word)}`, barHasIcon, arrowAfterIcon),
		]),
	]
		.filter(Boolean)
		.join("\n\n");
}
