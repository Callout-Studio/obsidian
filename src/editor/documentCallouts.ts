/** Read-only source occurrences. Registration/settings are deliberately absent. */
import type { CalloutRenderRole } from "../types";
import { scanLineForCalloutTokens, type LineCalloutToken, type ScanLineOptions } from "./calloutTokens";
import { htmlTagEnd } from "./htmlTags";
import { iterateMathSourceSteps, type MathSourceLine } from "./markdownMath";

/** To scan the text of such a line again, pass `withoutMath` as `visibleLine`, and `mathHidden`. */
export interface DocumentCalloutLine extends MathSourceLine {
	tokens: LineCalloutToken[];
}

export interface DocumentCallout {
	token: LineCalloutToken;
	lineIndex: number;
	lineOffset: number;
}

/** Longer than any tag that a person writes. It keeps the search linear. */
const LONGEST_TAG = 4096;

/**
 * Finds the raw HTML of a note, line after line. A `[!type]` is not on the page
 * inside of a tag, as in `<a title="[!tip]">`, in a `<!-- comment -->`, or in a
 * block whose text the browser takes as it is, like `<pre>`.
 */
class RawHtml {
	/** Where the last tag that was found ends in the note. */
	private end = 0;

	constructor(private readonly content: string) {}

	/** The tokens of a line that are on the page. Every line has to come by, in order. */
	onPage(
		{ lineOffset, lineText, withoutMath, html }: MathSourceLine,
		tokens: LineCalloutToken[],
	): LineCalloutToken[] {
		const hidden: [from: number, to: number][] = [[0, this.end - lineOffset]];
		if (html instanceof RegExp) {
			const close = html.exec(lineText);
			hidden.push([0, close ? close.index + close[0].length : lineText.length]);
		}
		for (let at = withoutMath.indexOf("<"); at !== -1; at = withoutMath.indexOf("<", at + 1)) {
			const from = lineOffset + at;
			if (from < this.end) continue;
			const length = htmlTagEnd(this.content.slice(from, from + LONGEST_TAG), 0);
			if (length === -1) continue;
			this.end = from + length;
			hidden.push([at, at + length]);
		}
		return tokens.filter((token) => !hidden.some(([from, to]) => from <= token.from && token.from < to));
	}
}

/** Null steps let async consumers yield during preparation and very long lines. */
export function* iterateDocumentCalloutSteps(
	content: string,
	options: ScanLineOptions = {},
): Generator<DocumentCalloutLine | null> {
	const rawHtml = content.includes("<") ? new RawHtml(content) : null;
	for (const line of iterateMathSourceSteps(content)) {
		if (!line) {
			yield null;
			continue;
		}
		const tokens = line.withoutMath.includes("[!")
			? scanLineForCalloutTokens(line.lineText, {
					...options,
					visibleLine: line.withoutMath,
					mathHidden: true,
					contentFrom: line.prefix.from,
					opensQuote: line.opensQuote,
				})
			: [];
		yield { ...line, tokens: rawHtml ? rawHtml.onPage(line, tokens) : tokens };
	}
}

/** Every source line is yielded exactly once, including empty/excluded lines. */
export function* iterateDocumentCalloutLines(
	content: string,
	options: ScanLineOptions = {},
): Generator<DocumentCalloutLine> {
	for (const line of iterateDocumentCalloutSteps(content, options)) if (line) yield line;
}

/**
 * One line as the whole document reads it: a fence opened ten lines up makes
 * it code, which the line on its own cannot know. Null past the last line.
 */
export function documentCalloutLineAt(
	content: string,
	lineIndex: number,
	options: ScanLineOptions = {},
): DocumentCalloutLine | null {
	for (const line of iterateDocumentCalloutLines(content, options)) {
		if (line.lineIndex === lineIndex) return line;
	}
	return null;
}

/** Full original token spans, metadata, role, line and absolute line offset. */
export function* iterateDocumentCallouts(content: string, options: ScanLineOptions = {}): Generator<DocumentCallout> {
	for (const { tokens, lineIndex, lineOffset } of iterateDocumentCalloutLines(content, options)) {
		for (const token of tokens) yield { token, lineIndex, lineOffset };
	}
}

/** Each callout of the document, for a caller that needs only its ID and form. */
export function forEachCalloutToken(
	content: string,
	cb: (rawId: string, role: CalloutRenderRole, lineIndex: number) => void,
): void {
	for (const { token, lineIndex } of iterateDocumentCallouts(content)) {
		cb(token.rawId, token.role, lineIndex);
	}
}
