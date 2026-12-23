/**
 * icons/data/codec.ts — Decoder for the bundled icon search indexes.
 *
 * Icon metadata is by far the largest thing in `main.js`, and Obsidian only
 * ever downloads that one file, so the indexes ship in a packed textual form
 * rather than as object literals. Three things make the difference:
 *
 * - keywords are stored once in a dictionary, and an icon refers to each by its
 *   distance from the one before it. Most distances fit in one or two
 *   characters, where the place in the dictionary needs three
 * - names and the dictionary are front-coded, so each sorted entry only carries
 *   the part that differs from the one before it
 * - the whole index is a handful of string constants, which the JS engine keeps
 *   as inert bytes until something actually calls decodeIndex()
 *
 * The encoder lives in `scripts/lib/encodeIndex.mjs`, and the generator asserts
 * a lossless round-trip through this decoder on every run, so the two cannot
 * drift apart silently.
 */
import type { IconEntry, IconIndex } from "../types";

export interface EncodedIndex {
	/** Front-coded, "\n"-joined icon names. */
	n: string;
	/** "\n"-joined labels, positionally aligned with `n`. Omitted when every
	 *  label is just its name. */
	l?: string;
	/** Front-coded, "\n"-joined sorted keyword dictionary. */
	k: string;
	/** One line per icon: its keywords' places in `k`. See {@link decodeRefs}. */
	kr: string;
	/** "\n"-joined category names. Omitted for packs with no taxonomy. */
	c?: string;
	/** One line per icon: its categories' places in `c`. */
	cr?: string;
}

/**
 * The digits of a reference: the ASCII characters that no kind of string has to
 * escape. A digit under {@link LAST} ends a number, and any other says that more
 * follow. The encoder has the same two constants.
 */
const DIGITS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#%&'()*+,-./:;<=>?@[]^_{|}~";
const LAST = 60;

const DIGIT_OF = new Uint8Array(128);
for (let i = 0; i < DIGITS.length; i++) DIGIT_OF[DIGITS.charCodeAt(i)] = i;

/** Read one icon's line of references: ascending, each stored as the gap after the one before it. */
export function decodeRefs(line: string): number[] {
	const refs: number[] = [];
	const more = DIGITS.length - LAST;
	let next = 0;
	let gap = 0;
	for (let i = 0; i < line.length; i++) {
		const digit = DIGIT_OF[line.charCodeAt(i)] ?? 0;
		if (digit >= LAST) {
			gap = gap * more + (digit - LAST) + 1;
			continue;
		}
		next += gap * LAST + digit;
		refs.push(next);
		next++;
		gap = 0;
	}
	return refs;
}

/**
 * Rebuild a front-coded list: each line is a base36 digit giving how many
 * leading characters it shares with the previous entry, then the rest.
 */
export function decodeFrontCoded(blob: string): string[] {
	if (blob.length === 0) return [];
	const out: string[] = [];
	let prev = "";
	for (const line of blob.split("\n")) {
		const shared = parseInt(line.slice(0, 1), 36);
		const value = prev.slice(0, shared) + line.slice(1);
		out.push(value);
		prev = value;
	}
	return out;
}

/** Expand a packed index into the entry list the picker searches. */
export function decodeIndex(enc: EncodedIndex): IconIndex {
	const names = decodeFrontCoded(enc.n);
	const labels = enc.l ? enc.l.split("\n") : null;
	const keywords = decodeFrontCoded(enc.k);
	const categories = enc.c && enc.c.length > 0 ? enc.c.split("\n") : [];

	// One line per icon. An icon with no keywords contributes an empty line, so
	// the line count stays aligned with the name count.
	const keywordLines = enc.kr.length === 0 ? [] : enc.kr.split("\n");
	const categoryLines = enc.cr && enc.cr.length > 0 ? enc.cr.split("\n") : [];

	const entries: IconEntry[] = names.map((name, i) => {
		const kwLine = keywordLines[i] ?? "";
		const catLine = categoryLines[i] ?? "";
		const entry: IconEntry = {
			name,
			categories: decodeRefs(catLine).map((r) => categories[r] ?? ""),
			keywords: decodeRefs(kwLine).map((r) => keywords[r] ?? ""),
		};
		const label = labels?.[i];
		if (label) entry.label = label;
		return entry;
	});

	return { entries, categories };
}

/**
 * Decode once and hand back the same object thereafter. Packs call this from
 * `loadIndex()`, so opening a source twice never re-parses it.
 */
export function memoizeIndex(build: () => IconIndex): () => Promise<IconIndex> {
	let cached: IconIndex | null = null;
	return () => {
		if (!cached) cached = build();
		return Promise.resolve(cached);
	};
}
