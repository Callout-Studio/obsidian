import { isMarkdownEscaped, type MarkdownSourceLine } from "../editor/markdownExclusions";
import { htmlTagEnd } from "../editor/htmlTags";
import type { MathSourceLine } from "../editor/markdownMath";
import { stripWikilinks } from "../editor/calloutTokens";

type Range = { from: number; to: number };

function mask(source: string, ranges: Range[]): string {
	const pieces: string[] = [];
	let at = 0;
	for (const { from, to } of ranges.sort((a, b) => a.from - b.from)) {
		if (to <= at) continue;
		pieces.push(
			source.slice(at, Math.max(at, from)),
			source.slice(Math.max(at, from), to).replace(/[^\r\n]/g, "\0"),
		);
		at = to;
	}
	return pieces.join("") + source.slice(at);
}

/**
 * Hide raw HTML: the tags, the comments and the like. A callout inside an element
 * stays as well, so for callouts its text is hidden too. A link there works, but
 * not in an HTML block, so for links the lines of all blocks are hidden.
 */
function maskHtml(source: string, lines: readonly MathSourceLine[], forLinks = false): string {
	const ranges: Range[] = [];
	for (const { html, lineOffset: from, lineText } of lines) {
		if (!html || (!forLinks && html === "blank")) continue;
		// A callout after the mark that ends the block is outside of it, as in "<!-- a --> [!tip]". A link there does not work.
		const end = forLinks || html === "blank" ? null : html.exec(lineText);
		ranges.push({ from, to: from + (end ? end.index + end[0].length : lineText.length) });
	}
	const voidTags = /^(?:area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/i;
	for (let at = 0; at < source.length; at++) {
		if (source[at] !== "<" || isMarkdownEscaped(source, at)) continue;
		const from = at;
		let to = htmlTagEnd(source, at);
		// In "i<n" there is no tag.
		if (to < 0) continue;
		const name = /^<([a-z][a-z\d-]*)(?=[\s>])/i.exec(source.slice(from, to))?.[1]?.toLowerCase();
		if (!forLinks && name && !voidTags.test(name) && !/\/\s*>$/.test(source.slice(from, to))) {
			let depth = 1,
				next = to;
			while (depth && (next = source.indexOf("<", next)) >= 0) {
				const end = htmlTagEnd(source, next);
				const tag = source.slice(next, Math.max(end, next));
				const nested = /^<(\/?)([a-z][a-z\d-]*)(?=[\s/>])/i.exec(tag);
				if (nested?.[2]!.toLowerCase() === name) {
					if (nested[1]) depth--;
					else if (!/\/\s*>$/.test(tag)) depth++;
				}
				next = Math.max(end, next + 1);
			}
			if (depth) {
				const blank = /\r?\n[ \t]*\r?\n/g;
				blank.lastIndex = to;
				next = blank.exec(source)?.index ?? source.length;
			}
			to = next;
		}
		ranges.push({ from, to });
		at = to - 1;
	}
	return mask(source, ranges);
}

function normalizeReference(label: string): string {
	return label.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Protect complete links, destinations, titles and defined shortcut references. */
function maskLinks(source: string, lines: readonly MarkdownSourceLine[]): string {
	const ranges: Range[] = [],
		references = new Set<string>();
	let continuation = false;
	for (const line of lines) {
		const text = source.slice(line.lineOffset, line.lineOffset + line.lineText.length);
		// A footnote's text is not a destination.
		const definition = /^\[(?!\^)([^\]\n]+)\]:/.exec(text.slice(line.prefix.from));
		if (definition) {
			references.add(normalizeReference(definition[1]!));
			ranges.push({ from: line.lineOffset, to: line.lineOffset + text.length });
			continuation = true;
		} else if (
			continuation &&
			text.trim() &&
			(/^[ \t]+/.test(text) || /^["'(]/.test(text.slice(line.prefix.from)))
		) {
			ranges.push({ from: line.lineOffset, to: line.lineOffset + text.length });
		} else continuation = false;
	}
	source = mask(source, ranges);
	ranges.length = 0;
	const opens: number[] = [];
	for (let at = 0; at < source.length; at++) {
		if (isMarkdownEscaped(source, at)) continue;
		if (source[at] === "\n" && source[at + 1] === "\n") opens.length = 0;
		if (source[at] === "[") {
			opens.push(at);
			continue;
		}
		if (source[at] !== "]") continue;
		const from = opens.pop();
		if (from === undefined) continue;
		let to = at + 1;
		if (source[to] === "(") {
			let depth = 1,
				quote = "";
			for (to++; to < source.length; to++) {
				if (isMarkdownEscaped(source, to)) continue;
				if (quote) {
					if (source[to] === quote) quote = "";
					continue;
				}
				if ((source[to] === '"' || source[to] === "'") && /\s/.test(source[to - 1]!)) {
					quote = source[to]!;
					continue;
				}
				if (source[to] === "\n" && source[to + 1] === "\n") break;
				if (source[to] === "(") depth++;
				if (source[to] === ")" && --depth === 0) {
					to++;
					break;
				}
			}
		} else if (source[to] === "[") {
			const end = source.indexOf("]", to + 1);
			const label = end < 0 ? null : source.slice(to + 1, end);
			// Adjacent callout pills are not unresolved reference links.
			if (
				label !== null &&
				!label.includes("\n") &&
				(!label.startsWith("!") || references.has(normalizeReference(label)))
			)
				to = end + 1;
		} else if (!references.has(normalizeReference(source.slice(from + 1, at)))) continue;
		if (to === at + 1 && source[to] === "[") continue;
		ranges.push({ from, to });
		at = to - 1;
	}
	return mask(source, ranges);
}

/**
 * What a callout may not be converted in, on top of what every search of a note
 * leaves alone (code, comments, frontmatter and math): raw HTML and links.
 */
export function portableCalloutMasks(lines: readonly MathSourceLine[]): string[] {
	const source = lines.map((line) => stripWikilinks(line.withoutMath)).join("\n");
	return maskLinks(maskHtml(source, lines), lines).split("\n");
}

/** A line with its `$$` blocks hidden. A formula in a paragraph is a part of its text, so only its characters are. */
function withFormulaText({ visible, withoutMath, mathBlock }: MathSourceLine): string {
	return mathBlock
		? withoutMath
		: withoutMath.replace(/\0/g, (hidden, at: number) => (visible[at] === hidden ? hidden : "\u0002"));
}

/** Link repair scans destinations, while preserving code, comments, HTML and math. */
export function portableHeadingLinkMask(lines: readonly MathSourceLine[], formulasAreText = false): string {
	const source = lines.map((line) => (formulasAreText ? withFormulaText(line) : line.withoutMath)).join("\n");
	return maskHtml(source, lines, true);
}
