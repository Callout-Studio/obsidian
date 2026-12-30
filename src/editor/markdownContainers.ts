/** Container prefixes shared by line classification and document exclusions. */
export interface MarkdownPrefix {
	from: number;
	indent: number;
	quoteDepth: number;
	/** The column of the text of the innermost list item, or 0 outside of a list. */
	listIndent: number;
	lastContainer: "quote" | "list" | null;
	/** Whether a bullet or a number stands before the last `>`: then the quote is a new one. */
	quoteInItem: boolean;
}

/**
 * Whether the quote that the text of a line is in starts on that line. Only
 * there Obsidian reads `[!type]` as a block callout; further down in a quote it
 * is text, which this plugin draws as an inline callout. `quotesAbove` says how
 * many quotes the line above is in.
 */
export function opensQuote(prefix: MarkdownPrefix, quotesAbove: number): boolean {
	return (
		prefix.lastContainer === "quote" &&
		prefix.indent === 0 &&
		(prefix.quoteInItem || prefix.quoteDepth > quotesAbove)
	);
}

/** {@link opensQuote} for a line of an editor, by the text of the line above it: "" when there is none. */
export function opensQuoteBelow(prefix: MarkdownPrefix, lineAbove: string): boolean {
	return opensQuote(prefix, markdownPrefix(lineAbove).quoteDepth);
}

/** A list item that later lines can still belong to. */
export interface OpenListItem {
	/** How many quotes it is in. */
	quoteDepth: number;
	/** The column its text starts at. */
	column: number;
	/** The kind of its bullet or number: `-`, `+`, `*`, `.` or `)`. */
	mark: string;
}

export interface NotePrefix extends MarkdownPrefix {
	/** The list items around the text of this line, from the outermost one in. */
	items: readonly OpenListItem[];
}

const LIST_MARK = /^(?:[-+*]|\d{1,9}[.)])(?=[ \t\r]|$)/;
/** A deeper list than any note has. It keeps the search linear. */
const MAX_ITEMS = 64;

function whitespace(line: string, start: number, column: number): { end: number; width: number } {
	let end = start,
		width = 0;
	while (line[end] === " " || line[end] === "\t") {
		width += line[end] === "\t" ? 4 - ((column + width) % 4) : 1;
		end++;
	}
	return { end, width };
}

/** The bullet or number at `at`, and where the text after it starts. Tab stops are counted from `tabsFrom`. */
function listItemAt(line: string, at: number, column: number, tabsFrom = 0) {
	const mark = LIST_MARK.exec(line.slice(at))?.[0];
	if (!mark) return null;
	const end = at + mark.length,
		textColumn = column + mark.length;
	const gap = whitespace(line, end, textColumn - tabsFrom);
	// More than four padding columns means one separator plus code indentation.
	const code = gap.width > 4;
	return {
		from: code ? end + 1 : gap.end,
		column: textColumn + (code ? 1 : Math.max(1, gap.width)),
		mark: mark.slice(-1),
	};
}

/**
 * The `>`, the bullets and the indentation at the start of a line that is read
 * alone. Nobody knows what is above it, so `> \t- a` is a bullet here: the tab
 * may well be the indentation of a list. With the whole note at hand, use
 * {@link notePrefix}. The published websites carry this function as well.
 */
export function markdownPrefix(line: string): MarkdownPrefix {
	let from = 0,
		quoteDepth = 0,
		column = 0,
		listIndent = 0;
	let lastContainer: MarkdownPrefix["lastContainer"] = null,
		afterItem = false,
		quoteInItem = false;
	for (;;) {
		const { end, width } = whitespace(line, from, column);
		const item = width <= 3 ? listItemAt(line, end, column + width) : null;
		if (item) {
			from = item.from;
			listIndent = column = item.column;
			lastContainer = "list";
			afterItem = true;
		} else if (width <= 3 && line[end] === ">") {
			from = end + 1;
			column += width + 1;
			if (line[from] === " " || line[from] === "\t") {
				from++;
				column++;
			}
			quoteDepth++;
			lastContainer = "quote";
			quoteInItem = afterItem;
		} else return { from: end, indent: width, quoteDepth, listIndent, lastContainer, quoteInItem };
	}
}

/**
 * Where a line across the page starts, or -1. `* * *` looks like three list
 * items. Read from the end, so that a line of many bullets is read only once.
 */
function ruleStart(line: string, end: number): number {
	const mark = line[end - 1];
	let start = -1,
		marks = 0;
	if (mark !== "-" && mark !== "*") return start;
	for (let at = end - 1; line[at] === mark || line[at] === " " || line[at] === "\t"; at--) {
		if (line[at] !== mark) continue;
		marks++;
		start = at;
	}
	return marks >= 3 ? start : -1;
}

/**
 * The `>`, the bullets and the indentation at the start of a line in a note, as
 * Reading view reads them. For a line without its note there is
 * {@link markdownPrefix}.
 *
 * `open` are the list items around the line before. How far a line is indented
 * says which of them it is still in: `\t- c` under `\t- b` leaves `b`, but not
 * the item that `b` is in. A blank line leaves only the items in a quote whose
 * `>` it does not have.
 *
 * Four more columns make a line code, but not if it goes on with what is above
 * it, however far to the right: the same kind of bullet or number is the next
 * item of the list, and a `>` is the next line of the quote. `quotesAbove` says
 * how many quotes the line above is in.
 */
export function notePrefix(line: string, open: readonly OpenListItem[], quotesAbove: number): NotePrefix {
	const blankFrom = line.trimEnd().length,
		rule = ruleStart(line, blankFrom);
	let from = 0,
		quoteDepth = 0,
		column = 0,
		tabsFrom = 0,
		kept = 0,
		inOpen = true;
	const opened: OpenListItem[] = [];
	let lastContainer: MarkdownPrefix["lastContainer"] = null,
		afterItem = false,
		quoteInItem = false;
	for (;;) {
		const { end, width } = whitespace(line, from, column - tabsFrom);
		let textColumn = column,
			left: OpenListItem | null = null;
		while (inOpen && open[kept]?.quoteDepth === quoteDepth) {
			const item = open[kept]!;
			if (end < blankFrom && column + width < item.column) {
				// Whoever leaves an item also leaves all that is in it.
				left = item;
				inOpen = false;
			} else {
				textColumn = item.column;
				kept++;
			}
		}
		let indent = Math.max(0, column + width - textColumn);
		// Outside of a list, one to three spaces and then a tab do not make code.
		const inItem = textColumn !== column || lastContainer === "list";
		if (indent > 3 && !inItem && /^ {1,3}\t/.test(line.slice(from, end))) indent = 3;
		const item = end === rule ? null : listItemAt(line, end, column + width, tabsFrom);
		if (item && (indent <= 3 || item.mark === left?.mark)) {
			({ from, column } = item);
			if (kept + opened.length < MAX_ITEMS) opened.push({ quoteDepth, column, mark: item.mark });
			lastContainer = "list";
			afterItem = true;
			inOpen = false;
		} else if ((indent <= 3 || quoteDepth < quotesAbove) && line[end] === ">") {
			from = end + 1;
			column += width + 1;
			if (line[from] === " ") {
				from++;
				column++;
			}
			// Tab stops start again at the quote's own text.
			tabsFrom = column;
			quoteDepth++;
			lastContainer = "quote";
			quoteInItem = afterItem;
		} else {
			const items = [...open.slice(0, kept), ...opened];
			const listIndent = items[items.length - 1]?.column ?? 0;
			return { from: end, indent, quoteDepth, listIndent, lastContainer, quoteInItem, items };
		}
	}
}
