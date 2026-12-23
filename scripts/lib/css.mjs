/**
 * scripts/lib/css.mjs — `styles.css` as a release carries it.
 *
 * The comments in `styles.css` explain Obsidian's cascade to the next person to
 * edit it. In a vault or on a published page they are only bytes, so both the
 * release and the website export take them out here.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * Comments that touch, or one of the places where `/*` does not start one: a
 * string, or an unquoted `url(…)`. An empty group marks what was left open.
 */
const COMMENT_OR_LITERAL =
	/(?:\/\*[\s\S]*?\*\/)+|\/\*(?<openComment>)|"(?:(?:[^"\\\n]|\\[\s\S])*"|(?<openString>))|'(?:(?:[^'\\\n]|\\[\s\S])*'|(?<openQuote>))|\burl\(\s*(?!["'\s])[^)]*\)/g;

/** Characters that would join into one word if nothing stood between them. */
const WORD_END = /[\w\-%\u0080-\uffff]/;
const WORD_START = /[\w\-%(\u0080-\uffff]/;

/**
 * `css` without its comments, or the lines that held nothing else.
 * @param {string} css
 * @returns {string}
 */
export function stripCssComments(css) {
	const stripped = css.replace(COMMENT_OR_LITERAL, (match, ...args) => {
		const { openComment, openString, openQuote } = args.at(-1);
		const offset = args.at(-3);
		if (openComment !== undefined) throw new Error(`the comment at character ${offset} is never closed`);
		if (openString !== undefined || openQuote !== undefined) {
			throw new Error(`the string at character ${offset} is never closed`);
		}
		if (!match.startsWith("/*")) return match;
		const joins = WORD_END.test(css.charAt(offset - 1)) && WORD_START.test(css.charAt(offset + match.length));
		return joins ? " " : "";
	});
	return stripped
		.split("\n")
		.map((line) => line.trimEnd())
		.filter((line, i, lines) => line !== "" || i === lines.length - 1)
		.join("\n");
}

/** Write the release's copy of `styles.css`, and return where it is. */
export function writeReleaseStyles(root) {
	const target = path.join(root, "dist", "styles.css");
	mkdirSync(path.dirname(target), { recursive: true });
	writeFileSync(target, stripCssComments(readFileSync(path.join(root, "styles.css"), "utf8")));
	return target;
}
