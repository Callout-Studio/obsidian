/**
 * utils/metadataLayout.ts — the three words after the pipe that lay out one
 * callout: `[!note|hide-title]`, `[!note|hide-icon]` and `[!note|end-icon]`.
 *
 * The words themselves are drawn in CSS alone (`manager/css/layoutWordsCSS.ts`),
 * for the same reason as the colours (`calloutMetadata.ts`): a stylesheet also
 * works on a website, where none of our code runs. What is here is for the few
 * places that have to know the words in code.
 *
 * Only `metadataWords.ts` is imported, because the website's renderer reads this
 * too, and must not need Obsidian.
 */
import type { CalloutRenderRole } from "../types";
import { metadataNamesWord } from "./metadataWords";

/**
 * In the order the menu shows them. No community theme uses any of them, and none
 * has a word with `left` or `right` in it: some snippets match those anywhere in the
 * metadata, and move the whole callout.
 */
export const LAYOUT_WORDS = ["hide-title", "hide-icon", "end-icon"] as const;

export type LayoutWord = (typeof LAYOUT_WORDS)[number];

/**
 * The words that are the plugin's here. One that the user's own snippet styles
 * (`taken`) is left to the snippet, like a colour.
 */
export const layoutWordsBeside = (taken: ReadonlySet<string>): readonly LayoutWord[] =>
	LAYOUT_WORDS.filter((word) => !taken.has(word));

/** The words of `words` that this metadata has in it, as the stylesheet finds them. */
export const namedLayoutWords = (
	metadata: string | null | undefined,
	words: readonly LayoutWord[] = LAYOUT_WORDS,
): LayoutWord[] => (metadata ? words.filter((word) => metadataNamesWord(metadata, word)) : []);

/**
 * The words that would change something, if they were added to `metadata`: what the
 * menu offers. A heading and an inline callout always keep one of the two, the icon or
 * the title, so where one is gone the other cannot be hidden.
 */
export function usefulLayoutWords(
	role: CalloutRenderRole,
	metadata: string,
	/** Whether the callout has an icon at all. */
	drawsIcon: boolean,
	words: readonly LayoutWord[],
): readonly LayoutWord[] {
	const named = new Set(namedLayoutWords(metadata, words));
	const hasIcon = drawsIcon && !named.has("hide-icon");
	const hasTitle = !named.has("hide-title");
	const isBlock = role === "regular";
	const changes: Record<LayoutWord, boolean> = {
		"hide-title": isBlock || hasIcon,
		"hide-icon": hasIcon && (isBlock || hasTitle),
		"end-icon": hasIcon && (role !== "inline" || hasTitle),
	};
	return words.filter((word) => !named.has(word) && changes[word]);
}
