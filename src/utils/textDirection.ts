/**
 * utils/textDirection.ts — which way a short text is read, by its first letter
 * that has a direction. It is what a browser does for `dir="auto"`.
 */

/** Strong RTL characters (Hebrew, Arabic + presentation forms, Syriac…). */
const RTL_CHAR = /[\u0591-\u07FF\uFB1D-\uFDFD\uFE70-\uFEFC]/;
/** Strong LTR characters (Latin, Greek, Cyrillic settle the direction). */
const LTR_CHAR = /[A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF]/;

/** Whether the first letter with a direction is read from right to left. */
export function isRtlText(text: string): boolean {
	for (const c of text) {
		if (RTL_CHAR.test(c)) return true;
		if (LTR_CHAR.test(c)) return false;
	}
	return false;
}
