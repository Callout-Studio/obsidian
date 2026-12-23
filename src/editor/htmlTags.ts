/** Raw HTML tags inside a paragraph. The blocks are in htmlBlock.ts. */

/** What holds no attributes, and how it ends. */
export const SPECIAL_TAGS = [
	["<!--", "-->"],
	["<![CDATA[", "]]>"],
	["<!", ">"],
	["<?", "?>"],
] as const;
/** A tag, or `<https://…>`. In "i<n" there is none. */
export const HTML_TAG =
	/<(?:[a-z][a-z\d-]*(?:\s+[a-z_:][\w.:-]*(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*\s*\/?|\/[a-z][a-z\d-]*\s*|[^\s<>@:]*(?:@|:\/)[^\s<>]*)>/iy;

/** Where the tag, the comment or the `<https://…>` at `at` ends, or -1 when none starts there, as in "i<n". */
export function htmlTagEnd(text: string, at: number): number {
	const special = SPECIAL_TAGS.find(([start]) => text.startsWith(start, at));
	let end = 0;
	if (special) {
		const close = special[1];
		end = text.indexOf(close, at + special[0].length) + close.length;
		if (end < close.length) return -1;
	} else {
		HTML_TAG.lastIndex = at;
		if (!HTML_TAG.test(text)) return -1;
		end = HTML_TAG.lastIndex;
	}
	// None goes on after an empty line.
	return /\n[ \t\r]*\n/.test(text.slice(at, end)) ? -1 : end;
}
