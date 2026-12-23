/** Raw HTML blocks: Obsidian reads no Markdown between their first and last line. */

const RAW_TAG = /^ {0,3}<(script|pre|style|textarea)(?:\s|>|$)/i;
const BLOCK_TAG =
	/^ {0,3}<\/?(?:address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul)(?:\s|\/?>|$)/i;
/** Any other tag that fills its line, which only starts a block between two paragraphs. */
const LONE_TAG = /^ {0,3}<\/?[a-z][a-z\d-]*(?:\s[^<>]*|\/)?>\s*$/i;

/**
 * What ends the HTML block that this line starts, or null when it starts none:
 * a pattern in the text (which may be on the same line), or the next blank line.
 * Comments are for the caller, because they also stand inside a line.
 */
export function htmlBlockEnd(text: string, betweenParagraphs: boolean): RegExp | "blank" | null {
	const raw = RAW_TAG.exec(text);
	if (raw?.[1]) return new RegExp(`</${raw[1]}\\s*>`, "i");
	if (/^ {0,3}<\?/.test(text)) return /\?>/;
	if (/^ {0,3}<!\[CDATA\[/.test(text)) return /\]\]>/;
	if (/^ {0,3}<![A-Z]/.test(text)) return />/;
	return BLOCK_TAG.test(text) || (betweenParagraphs && LONE_TAG.test(text)) ? "blank" : null;
}
