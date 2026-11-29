/**
 * editor/contextmenu/quoteLines.ts — which blockquote, and so which callout, a
 * source line belongs to.
 *
 * Built on quotePrefix.ts — its marker count and its `opensCallout` rule, that
 * `[!x]` opens a callout only on the first line of its quote — and adds the
 * two things a single line cannot tell. First, CommonMark lets a paragraph run
 * on through a line with fewer markers (a *lazy continuation*), and Obsidian
 * renders it that way: in
 *
 *     > [!note] Outer
 *     > > [!tip] Inner
 *     > > inner body
 *     > lazy line
 *
 * "lazy line" is part of the tip's paragraph, while the same line after a
 * blank `>` would be the note's. Second, a `[!x]` inside a fenced code block is
 * code. This module gives each line of a quoted block its effective depth and
 * says which lines really are callout headers — enough of the grammar to tell
 * nested callouts apart, not a Markdown parser.
 */
import { countQuoteMarkers, opensCallout, stripLeadingQuoteTokens } from "../quotePrefix";

/** One source line of a quoted block. */
export interface QuoteLine {
	/** The blockquote depth the line belongs to, lazy continuation included. */
	depth: number;
	/** Whether the line opens a callout: a header, not lazy, not in a fence. */
	isHeader: boolean;
}

const FENCE = /^(`{3,}|~{3,})/;
// What may interrupt a paragraph, and so can never be its lazy continuation.
const STARTS_BLOCK = /^(?:#{1,6}(?:\s|$)|`{3,}|~{3,}|[-*+][ \t]|\d{1,9}[.)][ \t]|(?:[-*_][ \t]*){3,}$|<)/;
// What a paragraph cannot be, so a line after it is never lazy.
const NOT_PARAGRAPH = /^(?:#{1,6}(?:\s|$)|(?:[-*_][ \t]*){3,}$)/;

/** The lines of one quoted block, top to bottom. */
export function analyzeQuoteLines(lines: readonly string[]): QuoteLine[] {
	const out: QuoteLine[] = [];
	let prevDepth = 0;
	let paragraphOpen = false;
	// The depth of the fenced code block the line is in, or null.
	let fenceDepth: number | null = null;
	let fenceMark = "";

	for (const line of lines) {
		const own = countQuoteMarkers(line);
		const text = stripLeadingQuoteTokens(line).text;
		const content = text.trim();
		// A fence closes on its own marker, or when its blockquote ends. Until
		// then every line is code at the fence's depth, whatever it starts with.
		if (fenceDepth !== null && own < fenceDepth) fenceDepth = null;
		if (fenceDepth !== null) {
			out.push({ depth: fenceDepth, isHeader: false });
			prevDepth = fenceDepth;
			if (content.startsWith(fenceMark)) fenceDepth = null;
			paragraphOpen = false;
			continue;
		}

		const lazy: boolean = own < prevDepth && paragraphOpen && content !== "" && !STARTS_BLOCK.test(content);
		const depth = lazy ? prevDepth : own;
		// Measured against the line above's *effective* depth, so a line that
		// only looks shallower than a lazy one is not taken for a new quote.
		out.push({ depth, isHeader: !lazy && opensCallout(text, own, prevDepth) });

		const fence = FENCE.exec(content);
		if (fence?.[1]) {
			fenceDepth = depth;
			fenceMark = fence[1];
			paragraphOpen = false;
		} else {
			paragraphOpen = lazy || (content !== "" && !NOT_PARAGRAPH.test(content));
		}
		prevDepth = depth;
	}
	return out;
}
