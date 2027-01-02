/** CodeMirror supplies document context; language-free previews use a weak cache. */
import type { EditorState, Text } from "@codemirror/state";
import { language, syntaxTree } from "@codemirror/language";
import { scanLineForCalloutTokens, type LineCalloutToken, type ScanLineOptions } from "../calloutTokens";
import { markdownPrefix, opensQuoteBelow } from "../markdownContainers";
import { iterateMarkdownSourceLines, maskInlineCode, type MarkdownSourceLine } from "../markdownExclusions";

const contexts = new WeakMap<Text, Map<number, MarkdownSourceLine>>();
const excluded = /codeblock|frontmatter|yaml|inline-code|math|comment/i;
const MASK = "\0";

function sourceLine(state: EditorState, from: number): MarkdownSourceLine | undefined {
	let lines = contexts.get(state.doc);
	if (!lines) {
		lines = new Map(
			Array.from(iterateMarkdownSourceLines(state.doc.toString()), (line) => [line.lineOffset, line]),
		);
		contexts.set(state.doc, lines);
	}
	return lines.get(state.doc.lineAt(from).from);
}

/**
 * `text`, the line at `from`, with a null character in place of every character
 * that is code, math, a comment or frontmatter. Offsets stay as they are.
 *
 * The syntax tree answers for what began on a line above. Obsidian's editor does
 * not know every code span that Reading view does, such as one in two backticks in
 * a quote, so those are masked after it. What is not parsed yet stays masked until
 * the language worker gets there.
 */
export function visibleLineText(state: EditorState, from: number, text: string): string {
	if (!state.facet(language)) return sourceLine(state, from)?.visible ?? MASK.repeat(text.length);
	const tree = syntaxTree(state);
	const end = Math.max(from, Math.min(from + text.length, tree.length));
	let visible = "",
		at = from;
	tree.iterate({
		from,
		to: end,
		enter(node) {
			if (!excluded.test(node.name)) return true;
			const start = Math.max(at, node.from),
				stop = Math.min(end, node.to);
			if (start < stop) {
				visible += text.slice(at - from, start - from) + MASK.repeat(stop - start);
				at = stop;
			}
			return false;
		},
	});
	visible += text.slice(at - from, end - from);
	return maskInlineCode(visible, MASK).padEnd(text.length, MASK);
}

/** Whether any of this range, which is in one line, is code, math, a comment or frontmatter. */
export function excludedEditorRange(state: EditorState, from: number, to: number): boolean {
	const line = state.doc.lineAt(from);
	const start = from - line.from,
		end = to - line.from;
	return visibleLineText(state, line.from, line.text).slice(start, end) !== line.text.slice(start, end);
}

/**
 * Whether Obsidian's editor reads the callout at `from` as the label of a link, as it does
 * with the second one in `[!tip][!note]`.
 */
export function isLinkLabel(state: EditorState, from: number): boolean {
	return syntaxTree(state).resolveInner(from, 1).name.includes("link-string");
}

/** The text of the line above the one at `from`. */
function lineAbove(state: EditorState, from: number): string {
	const { number } = state.doc.lineAt(from);
	return number > 1 ? state.doc.line(number - 1).text : "";
}

export function editorLineCalloutTokens(
	state: EditorState,
	from: number,
	text: string,
	options: ScanLineOptions = {},
): LineCalloutToken[] {
	const visibleLine = visibleLineText(state, from, text);
	if (!state.facet(language)) {
		const context = sourceLine(state, from);
		return context
			? scanLineForCalloutTokens(text, {
					...options,
					visibleLine,
					contentFrom: context.prefix.from,
					opensQuote: context.opensQuote,
				})
			: [];
	}
	// The language tree decides indented-code context; list continuations may
	// legitimately indent a token by four or more spaces.
	const indent = /^[ \t]*/.exec(text)?.[0].length ?? 0;
	const prefix = markdownPrefix(text.slice(indent));
	return scanLineForCalloutTokens(text, {
		...options,
		visibleLine,
		mathHidden: true,
		contentFrom: indent + prefix.from,
		opensQuote: opensQuoteBelow(prefix, lineAbove(state, from)),
	});
}
