/**
 * editor/markdownMath.ts — where a note holds math.
 *
 * Obsidian draws `$x$` and `$$x$$` as a formula, so a `[!tip]` inside one is
 * part of the formula and not a callout. Whatever counts callouts, or changes
 * them in the notes, has to leave it alone (documentCallouts.ts).
 *
 * The rules are those of Obsidian's Reading view, and most of them exist to
 * tell a formula from a price:
 *
 *   `$x$`     The opening `$` touches what follows it, the closing one touches
 *             what precedes it, and no digit follows the closing one. So
 *             "$5 and $10" is money. The two may sit on different lines of a
 *             paragraph, but not in two table cells, links or bold texts.
 *   `$$x$$`   Inside a paragraph, the same without the rules about spaces and
 *             digits.
 *   `$$`      At the start of a line it opens a block, which runs over blank
 *             lines up to a line that ends with `$$`.
 *
 * One rule is ours. Obsidian draws a block that is never closed as a formula to
 * the end of the note, the quote or the list item. Here it is only text: a
 * callout that is wrongly missing does more harm than one that is wrongly
 * counted, and an unfinished formula would hide every callout below it.
 *
 * What the lexer already hid (code, comments, frontmatter) opens no formula,
 * and raw HTML holds none. This file finds the paragraphs, the table cells and
 * the blocks; inlineMath.ts finds the formulas in the text of one.
 */
import { htmlBlockEnd } from "./htmlBlock";
import { hideFormulas } from "./inlineMath";
import { iterateMarkdownSourceSteps, type MarkdownSourceLine } from "./markdownExclusions";

export interface MathSourceLine extends MarkdownSourceLine {
	/**
	 * `visible`, with null characters over the formulas too. Look for callouts
	 * here. To ask whether a line has any text, use `visible`: a formula is text.
	 */
	withoutMath: string;
	/**
	 * Whether a formula holds the start, or the end, of the line itself: one that
	 * runs over a line break, or a block, which is made of whole lines.
	 */
	startsInMath: boolean;
	endsInMath: boolean;
	/** Whether the line belongs to a `$$` block, `$$` lines included. */
	mathBlock: boolean;
	/** What ends the block of raw HTML that the line is in (see `htmlBlockEnd`), or null outside of one. */
	html: RegExp | "blank" | null;
}

/** What a line can be in: a quote, or a list item, whose text needs this much indentation. */
type Container = "quote" | number;

interface Place {
	/** How many of the containers around the line before are around this one too. */
	kept: number;
	/** The containers that start on this line. */
	opened: Container[];
	/** Where the line's own text starts, and how far it is indented there. */
	from: number;
	indent: number;
	/** Whether it is one more row of the table before it. */
	row: boolean;
}

/** How the rows of a table start: all with a pipe, or none. */
type Table = "piped" | "bare";

/** A line of a paragraph, from its own text on. */
interface Piece {
	line: MarkdownSourceLine;
	from: number;
	indent: number;
}

/** More containers on one line than any note has. It keeps the search linear. */
const MAX_CONTAINERS = 64;
const LIST_MARK = /(?:[-+*]|(\d{1,9})[.)])(?=[ \t\r]|$)/y;
const LABEL = /^(?:\[(?:[^\]]\][ \t]|\^[^\]\s]+\]:)[ \t]*)?/u;
const RULE = /([-*_])(?:[ \t]*\1){2,}[ \t]*\r?$/y;
const HEADING_OR_FENCE = /(?:#{1,6}(?=[ \t\r]|$)|`{3}|~{3})/y;
const FENCE = /`{3}|~{3}/y;
const FOOTNOTE = /^\[\^[^\]\s]+\]:/;
const TABLE_RULE = /^\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?$/;
const BLOCK_START = /^ *(\${2,})[^$]*$/;
const BLOCK_END = /^[^$]*(\${2,})\s*$/;
/** The line under a heading. One with a space before it or after it is only text. */
const UNDERLINE = /^(?:=+|-{2,})\r?$/;
/** A pipe that is not the first character, without which a line is no table row. */
const ROW = /^(?:\\[\s\S]|[^\\])(?:\\[\s\S]|[^\\|])*\|/;

function matchAt(pattern: RegExp, text: string, at: number): RegExpExecArray | null {
	pattern.lastIndex = at;
	return pattern.exec(text);
}

const isBlank = (line: string, from: number): boolean => !/\S/.test(line.slice(from));
const isTableRule = (text: string): boolean => text.includes("|") && TABLE_RULE.test(text.trimEnd());
/** A tab before the pipe is no indentation, even where a part of it is left over. */
const rowStart = (line: string, from: number, indent: number): Table =>
	(indent === 0 || line[from - 1] === "\t") && line[from] === "|" ? "piped" : "bare";
/** Whether a line is the `| --- |` that makes a table of the paragraph before it. */
const startsTable = (paragraph: readonly Piece[], line: string, from: number, indent: number): boolean => {
	const [head, more] = paragraph;
	if (!head || more || !isTableRule(line.slice(from))) return false;
	const text = head.line.lineText;
	return text.includes("|") && rowStart(text, head.from, head.indent) === rowStart(line, from, indent);
};

/** Where the text of a line starts, after the box of a task or the `[^1]:` of a footnote. */
export const skipLabel = (line: string, from: number): number => from + LABEL.exec(line.slice(from))![0].length;

/**
 * Whether the text of a line, from `from` on, opens a `$$` block. The reader
 * below takes one that is never closed for text, but Obsidian draws all that
 * follows it as a formula. So a change to a note must not write a new one.
 */
export const opensMathBlock = (line: string, from: number): boolean =>
	BLOCK_START.test(line.slice(skipLabel(line, from)));

/** Whether a line without its `>` ends the quote before it, instead of going on in it. */
function endsQuote(line: string, at: number): boolean {
	const mark = matchAt(LIST_MARK, line, at);
	const text = line.slice(at);
	return (
		(mark !== null && Number(mark[1] ?? 1) === 1) ||
		matchAt(RULE, line, at) !== null ||
		matchAt(HEADING_OR_FENCE, line, at) !== null ||
		BLOCK_START.test(text) ||
		text.startsWith("<!--") ||
		htmlBlockEnd(text, false) !== null
	);
}

/**
 * Read the `>`, the bullets and the indentation at the start of a line.
 *
 * A line often leaves them out and still belongs to the quote or the list item
 * before it, so what a line is in depends on the lines above. The lexer's
 * `notePrefix` is not enough here: it does not follow a paragraph into such a
 * line, and it knows no tables.
 */
function placeOf(
	line: string,
	around: readonly Container[],
	afterBlank: number,
	paragraph: readonly Piece[],
	table: Table | null,
): Place {
	const blankFrom = line.trimEnd().length;
	let at = 0,
		column = 0,
		indent = 0,
		kept = 0,
		lazy = false;
	const readIndent = (): void => {
		for (; line[at] === " " || line[at] === "\t"; at++) {
			const width = line[at] === "\t" ? 4 - (column % 4) : 1;
			column += width;
			indent += width;
		}
	};
	const enterQuote = (): void => {
		at += line[at + 1] === " " ? 2 : 1;
		// Tab stops are counted from the quote's own text.
		column = indent = 0;
		readIndent();
	};
	readIndent();
	for (; kept < around.length; kept++) {
		const container = around[kept]!;
		if (container === "quote") {
			if (indent < 4 && line[at] === ">") enterQuote();
			// Far to the right, the line is code beside the quote.
			else if (at >= blankFrom || indent >= 4 || endsQuote(line, at)) break;
		} else if (at < blankFrom) {
			if (indent >= container) indent -= container;
			else if (
				kept >= afterBlank ||
				matchAt(LIST_MARK, line, at) ||
				matchAt(HEADING_OR_FENCE, line, at) ||
				(indent === 0 && matchAt(RULE, line, at))
			)
				break;
			else lazy = true;
		}
	}
	// The indentation of a line that does not reach the item's text means nothing.
	if (lazy && kept === around.length) indent = 0;
	const opened: Container[] = [];
	// In a table, even a `>` or a bullet is only text.
	if (kept === around.length && table === rowStart(line, at, indent) && ROW.test(line.slice(at)))
		return { kept, opened, from: at, indent, row: true };
	const goesOn = paragraph.length > 0 && kept === around.length;
	const isRule = goesOn && startsTable(paragraph, line, at, indent);
	while (!isRule && indent < 4 && kept + opened.length < MAX_CONTAINERS) {
		if (line[at] === ">") {
			enterQuote();
			opened.push("quote");
			continue;
		}
		const mark = matchAt(RULE, line, at) ? null : matchAt(LIST_MARK, line, at);
		// Inside a paragraph, a line that starts with "2." is not a list.
		if (!mark || (goesOn && !opened.length && Number(mark[1] ?? 1) !== 1)) break;
		const before = indent + mark[0].length;
		at += mark[0].length;
		column += mark[0].length;
		indent = 0;
		readIndent();
		// More than four spaces are one space and indented text.
		const gap = indent > 4 || at >= blankFrom ? 1 : indent;
		opened.push(before + gap);
		indent = Math.max(0, indent - gap);
	}
	return { kept, opened, from: at, indent, row: false };
}

const asIs = (line: MarkdownSourceLine): MathSourceLine => ({
	...line,
	withoutMath: line.visible,
	startsInMath: false,
	endsInMath: false,
	mathBlock: false,
	html: null,
});
const hideAll = (line: MarkdownSourceLine): MathSourceLine => ({
	...line,
	withoutMath: "\0".repeat(line.visible.length),
	startsInMath: true,
	endsInMath: true,
	mathBlock: true,
	html: null,
});

/** The lines of a paragraph, read as one text. */
function hideInParagraph(pieces: readonly Piece[]): MathSourceLine[] {
	// A space at the start of a line counts, because no formula ends after one.
	const lines = pieces.map(({ line, from, indent }, n) => ({ line, from: n && indent ? from - 1 : from }));
	const text = hideFormulas(
		lines.map(({ line, from }) => line.visible.slice(from)).join("\n"),
		lines.map(({ line, from }) => line.lineText.slice(from)).join("\n"),
	);
	let start = 0;
	return lines.map(({ line, from }) => {
		const end = start + line.visible.length - from;
		const hidden = {
			...asIs(line),
			withoutMath: line.visible.slice(0, from) + text.slice(start, end),
			startsInMath: text[start - 1] === "\0",
			endsInMath: text[end] === "\0",
		};
		start = end + 1;
		return hidden;
	});
}

/** A table row, whose cells are read apart. */
function hideInRow(line: MarkdownSourceLine): MathSourceLine {
	let from = 0;
	// A pipe parts two cells even inside code.
	const cells = (line.lineText.match(/(?:[^\\|]+|\\[\s\S])+|\||\\$/g) ?? []).map((raw) => {
		const cell = line.visible.slice(from, from + raw.length);
		from += raw.length;
		return hideFormulas(cell, raw);
	});
	return { ...asIs(line), withoutMath: cells.join("") };
}

/** The lexer's lines, with their formulas hidden as well. */
class MathReader {
	private containers: Container[] = [];
	/**
	 * The first of the containers in which the line before was blank, or Infinity.
	 * An empty line is blank in all of them, a lone `>` only in those in its quote.
	 */
	private afterBlank = Infinity;
	private inCode = false;
	private paragraph: Piece[] = [];
	/** The table that the reader is in. */
	private table: Table | null = null;
	/** In indented code that the lexer took for text, right after a quote or a list. */
	private indented = false;
	/** What ends the raw HTML that the reader is in. */
	private html: RegExp | "blank" | null = null;
	/** A `$$` that opened a block, and the lines since: a formula only once it is closed. */
	private block: { opener: Piece; width: number; lines: MarkdownSourceLine[] } | null = null;

	*read(line: MarkdownSourceLine): Generator<MathSourceLine | null> {
		const block = this.block;
		if (block) {
			const { kept, from } = placeOf(line.lineText, this.containers, this.afterBlank, [], null);
			if (kept === this.containers.length) {
				block.lines.push(line);
				this.setAfterBlank(isBlank(line.lineText, from));
				if ((BLOCK_END.exec(line.lineText)?.[1]?.length ?? 0) >= block.width) {
					this.block = null;
					yield* this.endParagraph();
					yield hideAll(block.opener.line);
					for (const each of block.lines) yield hideAll(each);
				} else if (block.lines.length % 64 === 0) yield null;
				return;
			}
			yield* this.giveUpBlock();
		}
		yield* this.readLine(line, true);
	}

	*end(): Generator<MathSourceLine | null> {
		yield* this.giveUpBlock();
		yield* this.endParagraph();
	}

	/** The block was never closed, so its lines are ordinary ones. */
	private *giveUpBlock(): Generator<MathSourceLine | null> {
		const block = this.block;
		if (!block) return;
		this.block = null;
		this.setAfterBlank(false);
		// With lines after it, the `$$` still ends the paragraph before it.
		if (block.lines.length) yield* this.endParagraph();
		yield* this.readText(block.opener, false);
		for (const line of block.lines) yield* this.readLine(line, false);
	}

	private setAfterBlank(blank: boolean): void {
		this.afterBlank = blank ? this.containers.lastIndexOf("quote") + 1 : Infinity;
	}

	private *endParagraph(): Generator<MathSourceLine> {
		const pieces = this.paragraph;
		this.paragraph = [];
		this.table = null;
		if (pieces.length) yield* hideInParagraph(pieces);
	}

	private *readLine(line: MarkdownSourceLine, mayOpenBlock: boolean): Generator<MathSourceLine | null> {
		const { lineText, visible } = line;
		const code = /\S/.test(lineText) && !/[^\0]/.test(visible);
		// Only the first line of code says where the code is.
		if (code && this.inCode) {
			if (this.html !== "blank" && this.html?.test(lineText)) this.html = null;
			yield asIs(line);
			return;
		}
		this.inCode = code;
		const { kept, opened, from, indent, row } = placeOf(
			lineText,
			this.containers,
			this.afterBlank,
			this.paragraph,
			this.table,
		);
		if (row && !code) {
			yield hideInRow(line);
			return;
		}
		const blank = isBlank(lineText, from);
		const left = kept < this.containers.length;
		if (this.html && !left && !(blank && this.html === "blank")) {
			yield { ...asIs(line), html: this.html };
			if (this.html !== "blank" && this.html.test(lineText)) this.html = null;
			this.setAfterBlank(blank);
			return;
		}
		this.html = null;
		// After a blank line in code, a bullet or a `>` is still a part of the code.
		if (code && indent < 4 && !matchAt(FENCE, lineText, from)) opened.length = 0;
		if (left || opened.length) this.containers = [...this.containers.slice(0, kept), ...opened];
		this.setAfterBlank(blank);
		if (left || opened.length || blank || code) yield* this.endParagraph();
		if (blank || code) {
			yield asIs(line);
			return;
		}
		const text = lineText.slice(from);
		const html = text.startsWith("<!--") ? /-->/ : htmlBlockEnd(text, !this.paragraph.length);
		if (html) {
			yield* this.endParagraph();
			if (html === "blank" || !html.test(text)) this.html = html;
			yield { ...asIs(line), html };
			return;
		}
		this.indented = (left || this.indented) && indent >= 4 && !this.paragraph.length && !this.table;
		if (this.indented) {
			yield asIs(line);
			return;
		}
		const innermost = opened[opened.length - 1];
		const piece: Piece = { line, from: typeof innermost === "number" ? skipLabel(lineText, from) : from, indent };
		const opener = mayOpenBlock && indent < 4 ? BLOCK_START.exec(visible.slice(piece.from)) : null;
		if (opener) this.block = { opener: piece, width: opener[1]!.length, lines: [] };
		else yield* this.readText(piece, innermost === "quote" && text.startsWith("[!"));
	}

	private *readText(piece: Piece, title: boolean): Generator<MathSourceLine | null> {
		const { line, from, indent } = piece;
		const text = line.lineText.slice(from);
		const [first, more] = this.paragraph;
		if (first && startsTable(this.paragraph, line.lineText, from, indent)) {
			this.paragraph = [];
			this.table = rowStart(line.lineText, from, indent);
			yield hideInRow(first.line);
			yield asIs(line);
			return;
		}
		// A heading, a rule and a callout's title do not go on in the next line.
		const alone =
			title ||
			matchAt(HEADING_OR_FENCE, text, 0) !== null ||
			matchAt(RULE, text, 0) !== null ||
			(first !== undefined && !more && indent === 0 && UNDERLINE.test(text));
		const ends =
			this.table || (first && FOOTNOTE.test(text) && FOOTNOTE.test(first.line.lineText.slice(first.from)));
		if (alone || ends) yield* this.endParagraph();
		this.paragraph.push(piece);
		if (alone) yield* this.endParagraph();
		else if (this.paragraph.length % 64 === 0) yield null;
	}
}

/**
 * Every line of a note, with its formulas found. The lexer's null checkpoints
 * pass through, so that a long note can still be read in steps.
 */
export function* iterateMathSourceSteps(content: string): Generator<MathSourceLine | null> {
	const steps = iterateMarkdownSourceSteps(content);
	// Without a `$` or a `<` there is no math and no HTML to find.
	if (!/[$<]/.test(content)) {
		for (const line of steps) yield line && asIs(line);
		return;
	}
	const reader = new MathReader();
	for (const line of steps) {
		if (line) yield* reader.read(line);
		else yield null;
	}
	yield* reader.end();
}
