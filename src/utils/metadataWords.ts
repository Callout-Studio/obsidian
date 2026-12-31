/**
 * utils/metadataWords.ts — the words after the pipe in `[!type|metadata]`: what
 * separates them, and how a word is found.
 *
 * What a word means is up to others: `calloutMetadata.ts` has the colours, and
 * `metadataLayout.ts` the words that hide or move the icon and the title.
 *
 * Nothing is imported here, because the website's renderer (`web/core.ts`) reads
 * the same words, and must not need Obsidian.
 *
 * Two conventions are in the wild and both must work:
 *
 * - **Spaces** — ITS Theme and the themes built on it match metadata with
 *   `[data-callout-metadata~=word]`, a whitespace-separated word list:
 *   `[!note|c-red wide]`.
 * - **Pipes** — the Callout Metadata plugin splits on `|` only:
 *   `[!note|50|orange|center]`.
 *
 * So any run of whitespace and/or pipes separates two words, and
 * `pink right`, `pink|right` and ` pink | right ` are the same two words.
 * "Whitespace" is CSS's, the only kind the stylesheet can see: a no-break
 * space joins two words rather than parting them. A comma is NOT a separator
 * either: `pink,` is one word that names nothing.
 */

/** One word of a metadata string, with its span inside that string. */
export interface MetadataWord {
	text: string;
	/** Offset of the first character, relative to the metadata string. */
	from: number;
	/** Offset just past the last character. */
	to: number;
}

/**
 * A word is a run of anything that is neither whitespace nor a pipe — CSS's
 * whitespace (space, tab, line feed, carriage return, form feed), which is all
 * `~=` splits on. A no-break space (Option+Space on a Mac) is part of a word
 * here exactly as it is to the stylesheet.
 */
const WORD_RE = /[^ \t\n\r\f|]+/g;

/** True for the characters that separate two metadata words. */
export const isMetadataSeparator = (ch: string): boolean =>
	ch === "|" || ch === " " || ch === "\t" || ch === "\n" || ch === "\r" || ch === "\f";

/**
 * The words of a metadata string, in order, with their offsets — the offsets
 * are what the autocomplete replaces when it swaps one word for another.
 */
export function metadataWords(metadata: string): MetadataWord[] {
	const words: MetadataWord[] = [];
	for (const match of metadata.matchAll(WORD_RE)) {
		const from = match.index ?? 0;
		words.push({ text: match[0], from, to: from + match[0].length });
	}
	return words;
}

/**
 * Lowercase ASCII letters only. Comparison has to agree with the stylesheet,
 * whose `[attr~="v" i]` flag folds ASCII case and nothing else — a JS
 * `toLowerCase()` here would let the PDF export colour a callout that the
 * screen leaves alone.
 */
export const foldMetadataCase = (word: string): string => word.replace(/[A-Z]/g, (c) => c.toLowerCase());

/**
 * How the stylesheet finds one word in `data-callout-metadata` — the six
 * attribute conditions `metadataColorCSS.ts` writes, and the same six that
 * {@link metadataNamesWord} evaluates for the PDF painters, so print and screen
 * cannot disagree about which callouts a word reaches. `~=` covers every
 * whitespace boundary; the other five every boundary that is a `|`.
 */
export const METADATA_WORD_FORMS: ReadonlyArray<{
	op: "~" | "^" | "$" | "*";
	value: (word: string) => string;
}> = [
	{ op: "~", value: (w) => w },
	{ op: "^", value: (w) => `${w}|` },
	{ op: "$", value: (w) => `|${w}` },
	{ op: "*", value: (w) => `|${w}|` },
	{ op: "*", value: (w) => `|${w} ` },
	{ op: "*", value: (w) => ` ${w}|` },
];

/** Whether the stylesheet's rule for `word` matches this metadata. */
export function metadataNamesWord(metadata: string, word: string): boolean {
	const attr = foldMetadataCase(metadata);
	const target = foldMetadataCase(word);
	return METADATA_WORD_FORMS.some(({ op, value }) => {
		const v = value(target);
		switch (op) {
			case "~":
				return attr.split(/[ \t\n\r\f]+/).includes(v);
			case "^":
				return attr.startsWith(v);
			case "$":
				return attr.endsWith(v);
			default:
				return attr.includes(v);
		}
	});
}
