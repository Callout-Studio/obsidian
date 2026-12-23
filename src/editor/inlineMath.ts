/**
 * editor/inlineMath.ts — the formulas in the text of one paragraph.
 *
 * A formula cannot start in one part of a text and end in another: not in two
 * links, two bold texts, or an HTML tag and what follows it. That is what keeps
 * most prices apart, so the parts are found by the rules of Obsidian's Reading
 * view, which differ from the usual ones in many small ways.
 *
 * One of those ways is left out: a formula may end inside code, and Obsidian
 * then reads the rest of that code as text, where one more formula can begin.
 */

/** Text between two marks: brackets, or the stars of a bold text. */
interface Group {
	end: number;
	/** Where the text goes on after the closing mark. */
	next: number;
	/** For a mark, the place before which nothing in this group closes it. */
	noClosing: Map<string, number>;
}

interface Bracket {
	close: number;
	/** Whether it holds another pair of the same kind. */
	nested: boolean;
}

/** Longer than any address with a `$` in it. This and MANY_STARS keep the search linear. */
const MAX_ADDRESS = 2000;
/** More stars than any bold text has. They are only text. */
const MANY_STARS = /([*_])\1{63,}/y;
/** What a backslash turns into ordinary text. */
const ESCAPED = /[!-/:-@[-`{-~]/;
/** What holds no attributes, and how it ends. */
const SPECIAL_TAGS = [
	["<!--", "-->"],
	["<![CDATA[", "]]>"],
	["<!", ">"],
	["<?", "?>"],
] as const;
/** A tag, or `<https://…>`. In "i<n" there is none. */
const HTML_TAG =
	/<(?:[a-z][a-z\d-]*(?:\s+[a-z_:][\w.:-]*(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*\s*\/?|\/[a-z][a-z\d-]*\s*|[^\s<>@:]*(?:@|:\/)[^\s<>]*)>/iy;
const WEB_ADDRESS = /(?:[Hh][Tt]{2}[Pp][Ss]?:\/\/|www\.)[A-Za-z\d-]+\.(?!\.)/y;
const ADDRESS_END = /[\s<]/g;
const LINK_ADDRESS =
	/^(?:<[^<>\n]*>|\S*)(?:\s+(?:"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\((?:\\[\s\S]|[^()\\])*\)))?$/;

function lengthAt(pattern: RegExp, text: string, at: number): number {
	pattern.lastIndex = at;
	return pattern.exec(text)?.[0].length ?? 0;
}

/** Every `[` and `(` with the one that closes it. */
function bracketPairs(text: string): Map<number, Bracket> {
	const pairs = new Map<number, Bracket>();
	const open: Record<string, Array<{ at: number; nested: boolean }>> = { "]": [], ")": [] };
	for (let at = 0; at < text.length; at++) {
		const ch = text[at]!;
		if (ch === "\\") at++;
		else if (ch === "[") open["]"]!.push({ at, nested: false });
		else if (ch === "(") open[")"]!.push({ at, nested: false });
		else {
			const around = open[ch];
			const opener = around?.pop();
			if (!around || !opener) continue;
			pairs.set(opener.at, { close: at, nested: opener.nested });
			const outer = around[around.length - 1];
			if (outer) outer.nested = true;
		}
	}
	return pairs;
}

/**
 * Where the text goes on after the link, the reference or the footnote whose
 * `[` is at `at`, or -1 when the brackets are only brackets.
 */
function afterLink(text: string, at: number, pairs: Map<number, Bracket>, to: number): number {
	const { close, nested } = pairs.get(at)!;
	const second = pairs.get(close + 1);
	if (second && second.close < to) {
		const inside = text.slice(close + 2, second.close);
		const isLink =
			text[close + 1] === "("
				? inside.length <= MAX_ADDRESS && LINK_ADDRESS.test(inside.trim())
				: inside !== "" && !second.nested;
		if (isLink) return second.close + 1;
	}
	return nested && text[at - 1] !== "^" ? -1 : close + 1;
}

/** Where the formula that opens before `from` ends, or -1. */
function closingDollar(text: string, mark: "$" | "$$", from: number, to: number): number {
	for (let at = from; at + mark.length <= to; at++) {
		if (text[at] === "\\") at++;
		else if (!text.startsWith(mark, at)) continue;
		else if (mark === "$$" || (at > from && !/[ \t]/.test(text[at - 1]!) && !/\d/.test(text[at + 1] ?? "")))
			return at + mark.length;
	}
	return -1;
}

/**
 * Whether the emphasis that opens before `from` is closed, and where. When it is
 * not, the place says how far there is nothing that could close it.
 */
function closingMark(text: string, mark: string, from: number, to: number): [closed: boolean, at: number] {
	const ch = mark[0];
	let blank = true;
	for (let at = from; at < to; at++) {
		if (ch === "~" || ch === "=") {
			const here = at + 2 <= to && text.startsWith(mark, at);
			if (here && (at === from || !/\s/.test(text[at - 1]!))) return [true, at];
			continue;
		}
		if (text[at] !== ch) {
			if (text[at] === "\\") at++;
			else if (/\s/.test(text[at]!)) continue;
			blank = false;
			continue;
		}
		let run = 1;
		while (at + run < to && text[at + run] === ch) run++;
		if (mark.length === 2 && run > 1) return blank && run === 2 ? [false, at] : [true, at + run - 2];
		if (mark.length === 1 && run % 2 === 1) {
			if (blank || run > 1 || text[at - 1] === ch) return [false, at];
			// The one mark that does not close inside a word.
			if (ch !== "_" || at + 1 >= to || !/\w/.test(text[at + 1]!)) return [true, at];
		}
		blank = false;
		at += run - 1;
	}
	return [false, to];
}

/**
 * Nulls over the formulas of one text, line breaks included, read left to right:
 * whatever opens first wins. `raw` is the same text with its code: nothing opens
 * in code, but what opened before it can end there.
 */
export function hideFormulas(text: string, raw: string): string {
	if (!text.includes("$")) return text;
	const pairs = bracketPairs(text);
	const groups: Group[] = [{ end: text.length, next: text.length, noClosing: new Map() }];
	const parts: string[] = [];
	let shown = 0,
		at = 0,
		addressEnd = 0;
	/** Where the next `-->` and the like are. */
	const tagEnds = new Map<string, number>();
	const isOpen = (group: Group, mark: string): boolean => at >= (group.noClosing.get(mark) ?? 0);
	/** What has no closing mark in a text has none in a part of it either. */
	const enter = (from: number, end: number, next: number): void => {
		groups.push({ end, next, noClosing: new Map(groups[groups.length - 1]!.noClosing) });
		at = from;
	};
	const formulaEnd = (group: Group): number => {
		const mark = text[at + 1] === "$" ? "$$" : "$";
		if (!isOpen(group, mark) || (mark === "$" && /[ \t]/.test(text[at + 1] ?? " "))) return -1;
		const end = closingDollar(raw, mark, at + mark.length, group.end);
		if (end < 0) group.noClosing.set(mark, group.end);
		return end;
	};
	const tagEnd = (): number => {
		const special = SPECIAL_TAGS.find(([start]) => text.startsWith(start, at));
		if (!special) return at + lengthAt(HTML_TAG, text, at);
		const from = at + special[0].length;
		const close = special[1];
		let end = tagEnds.get(close) ?? -1;
		if (end < from) {
			end = text.indexOf(close, from);
			if (end < 0) end = text.length;
			tagEnds.set(close, end);
		}
		return end + close.length;
	};
	const enterEmphasis = (group: Group): boolean => {
		const ch = text[at]!;
		const marks = text[at + 1] === ch ? [ch + ch] : [];
		if (ch === "*" || ch === "_") marks.push(ch);
		else if (/\s/.test(text[at + 2] ?? " ")) return false;
		for (const mark of marks) {
			if (!isOpen(group, mark)) continue;
			const [closed, end] = closingMark(raw, mark, at + mark.length, group.end);
			if (closed) {
				enter(at + mark.length, end, end + mark.length);
				return true;
			}
			group.noClosing.set(mark, end);
		}
		return false;
	};
	while (at < text.length) {
		const group = groups[groups.length - 1]!;
		if (at >= group.end) {
			at = group.next;
			groups.pop();
			continue;
		}
		const ch = text[at]!;
		if (ch === "\\") {
			at += ESCAPED.test(text[at + 1] ?? "") ? 2 : 1;
			continue;
		}
		if (ch === "$") {
			const end = formulaEnd(group);
			if (end < 0) at++;
			else {
				parts.push(text.slice(shown, at), "\0".repeat(end - at));
				shown = at = end;
			}
			continue;
		}
		if (ch === "<") {
			const end = tagEnd();
			at = end > at && end <= group.end ? end : at + 1;
			continue;
		}
		// A `$` in an address is only a character. The address ends with its link or its bold text.
		if (lengthAt(WEB_ADDRESS, text, at)) {
			if (addressEnd <= at) {
				ADDRESS_END.lastIndex = at;
				addressEnd = ADDRESS_END.exec(text)?.index ?? text.length;
			}
			at = addressEnd;
			continue;
		}
		const close = ch === "[" ? pairs.get(at)?.close : undefined;
		if (close !== undefined && close < group.end) {
			const next = afterLink(text, at, pairs, group.end);
			// `[[…]]` is a wikilink, and its `$` belongs to a note's name.
			if (pairs.get(at + 1)?.close === close - 1) at = close + 1;
			else if (next < 0) at++;
			else enter(at + 1, close, next);
			continue;
		}
		const stars = lengthAt(MANY_STARS, text, at);
		if (stars) at += stars;
		else if (!"*_~=".includes(ch) || !enterEmphasis(group)) at++;
	}
	return parts.join("") + text.slice(shown);
}
