/**
 * manager/otherApps/layoutRules.ts — `hide-title`, `hide-icon` and `end-icon` in an app
 * that is not Obsidian: the part of `stylesheet.ts` that is about these words.
 *
 * The icon, and a name that nobody wrote, are drawn by the sheet, so there the words are
 * easy. A title is the user's own text: it stands in the same line as the callout, with
 * no element around it. So the icon is taken out of that line, to the side where the
 * word puts it, and the line is pushed out of sight in a heading and shrunk to nothing in
 * a box.
 *
 * Which side is which has to be said: the direction of the line is another thing that a
 * stylesheet cannot see. The copy says it (`IN_RTL_LINE`).
 */
import type { DrawnBlock } from "../../utils/blockStyleChoice";
import { LAYOUT_WORDS } from "../../utils/metadataLayout";
import { rule } from "../css/cssText";
import { ANY_CALLOUT, IN_RTL_LINE, laidOutBy, usedAs } from "./anchor";
import { barOf, boxOf, inBar, inBox, LINK, shapesOf, titledAs } from "./shapes";

const AT_END = laidOutBy("end-icon");
const AT_START = `:not(${AT_END})`;
const NO_ICON = laidOutBy("hide-icon");
const UNTITLED_BAR = usedAs("heading-untitled");
const UNTITLED_BOX = usedAs("block-untitled");

interface BoxMeasures {
	padding: DrawnBlock["padding"];
	/** What a box's icon and the gap after it take, inside a `calc()`. */
	iconRoom: string;
}

/** The rules for the lines that are read in one direction. */
function sideRules(rtl: boolean, { padding, iconRoom }: BoxMeasures): string[] {
	const line = rtl ? IN_RTL_LINE : `:not(${IN_RTL_LINE})`;
	const [start, end] = rtl ? ["right", "left"] : ["left", "right"];
	const beside = [
		// An icon beside the content, at one side of the box or at the other.
		[start, padding.start, `${UNTITLED_BOX}${AT_START}:not(${NO_ICON})`],
		[end, padding.end, UNTITLED_BOX + AT_END],
	] as const;
	return [
		rule(`:is(${inBar(AT_END + line)}, ${inBox(AT_END + line)})`, [`  float: ${end};`]),
		// Also a callout that shows nothing at all: the space after it is then no longer
		// between it and the title, so the title starts at the edge.
		rule(
			`:is(${inBar(UNTITLED_BAR + AT_START + line)}, ${inBar(titledAs("heading") + NO_ICON + line)}, ${inBox(titledAs("block") + NO_ICON + line)})`,
			[`  float: ${start};`],
		),
		rule(barOf(LINK + UNTITLED_BAR + line), [`  direction: ${rtl ? "rtl" : "ltr"};`]),
		...beside.flatMap(([side, room, which]) => [
			rule(boxOf(LINK + which + line), [
				"  position: relative;",
				`  padding-${side}: calc(${room}px + ${iconRoom});`,
			]),
			rule(inBox(which + line), [
				"  position: absolute;",
				"  float: none;",
				`  top: ${padding.top}px;`,
				`  ${side}: ${room}px;`,
			]),
		]),
	];
}

/**
 * Every rule for the three words. `noIcon` is what a callout without an icon says of
 * itself.
 */
export function layoutRules(noIcon: readonly string[], measures: BoxMeasures): string[] {
	const { start, end } = measures.padding;
	const named = laidOutBy("hide-title");
	const laidOut = LAYOUT_WORDS.map((word) => boxOf(LINK + laidOutBy(word)));
	const apart = boxOf(LINK + usedAs("block-untitled-apart"));
	const nameAndEnd = `:is(${inBar(usedAs("heading-name") + AT_END)}, ${inBox(usedAs("block-name") + AT_END)})`;
	const untitledBox = `${boxOf(LINK + UNTITLED_BOX)} > p:first-child`;
	return [
		"/* The words that lay a callout out: hide-icon, end-icon and hide-title. */",
		rule(shapesOf(`a${ANY_CALLOUT}${NO_ICON}`), noIcon),
		rule(`${LINK}${AT_END}::before`, ["  order: 1;", "  margin-inline: 0.3em 0;"]),
		rule(`:is(${inBar(AT_END)}, ${inBox(AT_END)})::before`, ["  margin-inline-end: 0;"]),
		rule(`${LINK}${named}::before`, ["  margin-inline: 0;"]),
		rule(`${LINK}${named}::after`, ["  content: none;"]),
		// A box with nothing in it keeps its name.
		rule(`${inBox(usedAs("block-name") + named)}::after`, ["  content: var(--cs-name, attr(title));"]),

		// None of them leaves an indent, also where the text is aligned with the title.
		rule(laidOut.join(", "), [`  padding-inline: ${start}px ${end}px;`]),
		rule(laidOut.map((box) => `${box} > p:first-child`).join(", "), ["  text-indent: 0;"]),
		// As high as the line that the icon was in, so it is in the middle of it.
		rule(`:is(${inBar()}, ${inBox()}):is(${AT_END}, ${UNTITLED_BAR}, ${UNTITLED_BOX})`, [
			"  line-height: inherit;",
		]),
		rule(barOf(LINK + UNTITLED_BAR), ["  overflow: hidden;", "  text-indent: 100vw;", "  white-space: nowrap;"]),
		// Something has to make the line, also where there is no title.
		rule(`${barOf(LINK + UNTITLED_BAR)}::after`, ['  content: "\\200b";']),
		rule(`${untitledBox}::first-line`, ["  font-size: 0;", "  line-height: 0;"]),
		rule(inBox(UNTITLED_BOX), ["  font-size: 1em;"]),
		// Nothing is left of the title, so nothing parts it from what is under it.
		rule(`${apart} > p:first-child`, ["  margin-bottom: 0;"]),
		rule(`${apart} > p:first-child + *`, ["  margin-top: 0;"]),
		...sideRules(false, measures),
		...sideRules(true, measures),
		// The name is in the callout, so the callout is as wide as the line and its icon goes to the end.
		rule(nameAndEnd, ["  float: none;", "  width: calc(100% + 1em);"]),
		rule(`${nameAndEnd}::before`, ["  margin-inline-start: auto;"]),
	];
}
