/** Read-only source occurrences. Registration/settings are deliberately absent. */
import type { CalloutRenderRole } from "../types";
import { scanLineForCalloutTokens, type LineCalloutToken, type ScanLineOptions } from "./calloutTokens";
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

/** Null steps let async consumers yield during preparation and very long lines. */
export function* iterateDocumentCalloutSteps(
	content: string,
	options: ScanLineOptions = {},
): Generator<DocumentCalloutLine | null> {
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
					blockQuote: line.prefix.lastContainer === "quote",
				})
			: [];
		yield { ...line, tokens };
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
