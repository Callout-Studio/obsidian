/**
 * manager/otherApps/shapes.ts — how the stylesheet for other apps finds a callout on a
 * page that has nothing but headings, quotes and links: the link itself, the heading
 * that starts with it (a bar), and the quote that does (a box). `stylesheet.ts` tells
 * why, and draws them.
 */
import { ANY_CALLOUT, usedAs } from "./anchor";

/** In a quote Obsidian draws `> ## [!tip]` as an inline callout, so a heading there is not one of these. */
export const HEADING = ":is(h1, h2, h3, h4, h5, h6):not(blockquote *)";

/**
 * The two places where a heading or a paragraph starts with `link`: right in it,
 * or in a `<span>`, which some apps put around every piece of a line. In a heading
 * the link to the heading itself may come before it.
 */
export const atStart = (link: string, parent = ""): string => {
	const first = ':is(:first-child, [class*="anchor"]:first-child + *)';
	return `${parent}> ${link}${first}, ${parent}> span:first-child > ${link}:first-child`;
};

/** A heading, and a quote, that starts with `link`. */
export const barOf = (link: string): string => `${HEADING}:has(${atStart(link)})`;
export const boxOf = (link: string): string => `blockquote:has(${atStart(link, "> p:first-child ")})`;

/** One of GitHub's alerts, by the names that GitHub gave the parts of it. */
export const ALERT = ".markdown-alert";
export const ALERT_TITLE = `${ALERT}-title`;
export const ALERTS = ["note", "tip", "important", "warning", "caution"];
export const alertOf = (word: string): string => `${ALERT}-${word}`;

/**
 * A callout in any of its shapes. In an `:is()`, because a browser that does not
 * know `:has()` leaves only that part of it out, and not the whole rule.
 */
export const shapesOf = (link: string, alerts: readonly string[] = []): string =>
	`:is(${[link, barOf(link), boxOf(link), ...alerts].join(", ")})`;

export const LINK = `a[title]${ANY_CALLOUT}`;
export const BAR_LINK = LINK + usedAs("heading");
export const BOX_LINK = LINK + usedAs("block");
export const BAR = barOf(BAR_LINK);
export const BOX = boxOf(BOX_LINK);
export const ANY_BOX = `:is(${BOX}, ${ALERT})`;

/** The link that a bar and a box start with; `which`, only some of them. */
export const inBar = (which = ""): string => `:is(${atStart(BAR_LINK + which, `${BAR} `)})`;
export const inBox = (which = ""): string => `:is(${atStart(BOX_LINK + which, `${BOX} > p:first-child `)})`;
export const FRONT = `:is(${inBar()}, ${inBox()})`;
export const titledAs = (use: "heading" | "block"): string => `:not(${usedAs(`${use}-name`)})`;
export const TITLED = `:is(${inBar(titledAs("heading"))}, ${inBox(titledAs("block"))})`;
