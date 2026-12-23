/**
 * scripts/lib/encodeIndex.mjs — Encoder for the bundled icon search indexes.
 *
 * The counterpart to src/icons/data/codec.ts. Build-time only: it never reaches
 * the plugin bundle. generate-icon-packs.mjs asserts that decoding this output
 * reproduces the input exactly, so the two halves cannot drift apart.
 *
 * Format notes live in the decoder; the short version is that keywords are
 * pooled into a front-coded dictionary and referenced by the distance from the
 * reference before them, one line of references per icon.
 */

/** The decoder's `DIGITS` and `LAST`. */
const DIGITS =
	"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#%&'()*+,-./:;<=>?@[]^_{|}~";
const LAST = 60;

/** Write one icon's references, which must ascend: each is the gap after the one before it. */
export function encodeRefs(refs) {
	const more = DIGITS.length - LAST;
	let line = "";
	let next = 0;
	for (const ref of refs) {
		if (ref < next) throw new Error(`references must be ascending: ${refs.join(", ")}`);
		const gap = ref - next;
		let code = DIGITS[gap % LAST];
		for (let rest = Math.floor(gap / LAST); rest > 0; rest = Math.floor((rest - 1) / more)) {
			code = DIGITS[LAST + ((rest - 1) % more)] + code;
		}
		line += code;
		next = ref + 1;
	}
	return line;
}

/** One line per entry: where each of its `terms` stands in `list`. */
function encodeRefLines(entries, terms, list) {
	const indexOf = new Map(list.map((term, i) => [term, i]));
	return entries
		.map((e) => encodeRefs([...new Set(terms(e))].map((term) => indexOf.get(term)).sort((a, b) => a - b)))
		.join("\n");
}

/**
 * Front-code a sorted list: each entry becomes one base36 digit for the number
 * of leading characters shared with its predecessor, then the remainder. A list
 * that is not sorted comes back right too, and only saves less.
 *
 * The shared prefix is capped at 35 because it has to fit in a single base36
 * digit; longer real prefixes simply encode less of the saving, never wrongly.
 */
export function encodeFrontCoded(sorted) {
	const lines = [];
	let prev = "";
	for (const value of sorted) {
		let shared = 0;
		const max = Math.min(prev.length, value.length, 35);
		while (shared < max && prev[shared] === value[shared]) shared++;
		lines.push(shared.toString(36) + value.slice(shared));
		prev = value;
	}
	return lines.join("\n");
}

/**
 * Pack `entries` ({ name, label?, categories, keywords }) into the bundled form.
 *
 * Any string containing a newline would corrupt the line-per-icon framing, so
 * this throws rather than emitting an index that decodes into garbage.
 */
export function encodeIndex(entries) {
	for (const e of entries) {
		const fields = [e.name, e.label ?? "", ...e.categories, ...e.keywords];
		if (fields.some((f) => f.includes("\n"))) {
			throw new Error(`newline in index data for "${e.name}"`);
		}
	}

	const keywordDict = [
		...new Set(entries.flatMap((e) => e.keywords)),
	].sort();
	const categoryList = [
		...new Set(entries.flatMap((e) => e.categories)),
	].sort();

	const encoded = {
		n: encodeFrontCoded(entries.map((e) => e.name)),
		k: encodeFrontCoded(keywordDict),
		kr: encodeRefLines(entries, (e) => e.keywords, keywordDict),
	};

	// Labels only earn their bytes when at least one differs from its name, and
	// then only the ones that do. An entry with nothing to say contributes an
	// empty line, which `decodeIndex` reads back as *no label at all* rather
	// than as one — so the tooltip still falls through to its prettified name
	// instead of being handed the raw id, and the column costs the length of
	// the labels rather than of every name in the library. A label identical to
	// its name is the same thing as none, and is dropped either way.
	const labelOf = (e) => (e.label && e.label !== e.name ? e.label : "");
	if (entries.some((e) => labelOf(e))) {
		encoded.l = entries.map(labelOf).join("\n");
	}

	if (categoryList.length > 0) {
		encoded.c = categoryList.join("\n");
		encoded.cr = encodeRefLines(entries, (e) => e.categories, categoryList);
	}

	return encoded;
}

/** Render an encoded index as a TypeScript module body. */
export function encodedIndexLiteral(encoded) {
	const parts = Object.entries(encoded).map(([key, value]) => `\t${key}: ${JSON.stringify(value)},`);
	return `{\n${parts.join("\n")}\n}`;
}
