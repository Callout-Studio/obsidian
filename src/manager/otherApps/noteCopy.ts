/**
 * manager/otherApps/noteCopy.ts — a note's text for an app that is not Obsidian:
 * the note as it is, and after it one line for each callout, which makes a link
 * of it (`anchor.ts`).
 *
 * The user's own text stays exactly as it was written. The lines go into a copy
 * and never into the note: Obsidian also makes links of them, and in Reading
 * view a heading or an inline callout that is a link is not drawn.
 *
 * Which `[!word]` is a callout, and what it is there, is up to the lexer that
 * the note itself is drawn with, so a word in a code block gets no line.
 */
import { iterateDocumentCalloutLines } from "../../editor/documentCallouts";
import { nestedInlineTokens, type LineCalloutToken } from "../../editor/calloutTokens";
import type { CalloutDefinition, PluginSettings } from "../../types";
import { calloutIdentity, calloutTokenLabel } from "../../utils/calloutId";
import { activeMetadataColorEntries, resolveMetadataColor } from "../../utils/calloutMetadata";
import { namedLayoutWords, type LayoutWord } from "../../utils/metadataLayout";
import { isRtlText } from "../../utils/textDirection";
import { calloutAddress, type CalloutUse } from "./anchor";

/** One `[!word]` of the note, in all the places where it is written. */
interface Word {
	/** The first of them. */
	token: LineCalloutToken;
	/** Every way that it is written, for an app that reads the brackets letter by letter. */
	labels: Map<string, string>;
	/** Whether a heading, or a quote, that starts with it has a title of its own. Undefined: none starts with it. */
	heading?: boolean;
	block?: boolean;
	/** What is under the titles of those quotes: whether each has something, and whether an empty line comes first. */
	content?: { everywhere: boolean; apart: boolean };
	/** Whether the first text that is beside its icon is read from right to left. Undefined: there is none. */
	lineRtl?: boolean;
}

/** A quote that starts with a callout, until the first line under its title that says something. */
interface OpenQuote {
	word: Word;
	depth: number;
	title: string;
	/** An empty line was passed. */
	apart: boolean;
}

/** What may still be open where the note ends, and would take the new lines in: a code block or a comment. */
const CLOSERS = ["", "``````", "~~~~~~", "-->"];

/** The same for all that Obsidian reads as one callout. */
const wordKey = (word: string): string => word.replace(/\s+/g, " ").replace(" ]", "]").toLowerCase();

/** The same for all that every app reads as one label. To some, a no-break space or a space before the bracket is another. */
const labelKey = (label: string): string => label.replace(/[ \t]+/g, " ").toLowerCase();

/**
 * Whether Markdown reads `[!word]` as a label: with at most 999 characters between
 * the brackets, and no backslash before the last one. The line of another word is
 * plain text, and it would make plain text of the lines after it too.
 */
const canBeLabel = (word: string): boolean => word.length <= 1001 && !word.endsWith("\\]");

/** A name between the quotes of a link title. The marks that mean something there are written as entities. */
const inQuotes = (name: string): string =>
	`"${name.replace(/\s+/g, " ").replace(/[&<>"\\]/g, (mark) => `&#${mark.charCodeAt(0)};`)}"`;

/** Whether a line that is added after `text` is read as Markdown. */
function isReadAfter(text: string): boolean {
	let read = false;
	for (const { tokens } of iterateDocumentCalloutLines(`${text}[!x]`)) read = tokens.length > 0;
	return read;
}

/** How deep in quotes a line is, and what it says there. */
function quotedLine(lineText: string): { depth: number; said: string } {
	const marks = /^[\s>]*/.exec(lineText)?.[0] ?? "";
	return { depth: marks.split(">").length - 1, said: lineText.slice(marks.length).trim() };
}

/** Note what is under the title of `quote`, which is `said`, or nothing. */
function closeQuote({ word, title, apart }: OpenQuote, said: string): void {
	word.content = {
		everywhere: said !== "" && (word.content?.everywhere ?? true),
		apart: word.content?.apart ?? apart,
	};
	// Beside the icon is the title, or, where that is hidden, what is under it.
	const line = hidesTitle(word) ? said || title : title;
	if (line !== "") word.lineRtl ??= isRtlText(line);
}

const hidesTitle = (word: Word): boolean => namedLayoutWords(word.token.metadata, ["hide-title"]).length > 0;

/** Every callout that Obsidian draws in the note, in the order of the note. */
function findWords(text: string, { headingCallouts, inlineCallouts }: PluginSettings): Word[] {
	const words = new Map<string, Word>();
	let quote: OpenQuote | null = null;
	for (const { lineText, tokens } of iterateDocumentCalloutLines(text, {
		inlineContent: inlineCallouts.allowContent,
	})) {
		if (quote) {
			const { depth, said } = quotedLine(lineText);
			const isInside = depth >= quote.depth;
			if (isInside && said === "") quote.apart = true;
			else {
				closeQuote(quote, isInside ? said : "");
				quote = null;
			}
		}
		const nested = nestedInlineTokens(tokens);
		for (const token of tokens) {
			const { role } = token;
			if (role === "heading" && !headingCallouts.enabled) continue;
			if (role === "inline" && (!inlineCallouts.enabled || token.contentOpen || nested.has(token))) continue;
			const written = lineText.slice(token.from, token.to);
			// In a table a pipe has a backslash before it. Some apps take it off before they look for the link.
			const plain = written.replace("\\|", "|");
			if (!canBeLabel(plain)) continue;
			const word = words.get(wordKey(plain)) ?? { token, labels: new Map<string, string>() };
			words.set(wordKey(plain), word);
			for (const label of [written, plain])
				if (!word.labels.has(labelKey(label))) word.labels.set(labelKey(label), label);
			// A `+` or a `-` right after a block callout folds it and is not a title.
			const title = lineText
				.slice(token.to)
				.replace(role === "regular" ? /^[+-]/ : "", "")
				.trim();
			if (role === "heading") {
				word.heading ||= title !== "";
				if (title !== "") word.lineRtl ??= isRtlText(title);
			}
			if (role === "regular") {
				word.block ||= title !== "";
				quote = { word, depth: quotedLine(lineText.slice(0, token.from)).depth, title, apart: false };
			}
		}
	}
	if (quote) closeQuote(quote, "");
	return [...words.values()];
}

/**
 * The copy, or null when the note has no callout that Obsidian draws.
 *
 * `defs` are the callouts that the stylesheet knows. A note may use another one:
 * it keeps its own word, and the stylesheet draws it as the fallback callout.
 */
export function noteCopy(text: string, defs: readonly CalloutDefinition[], settings: PluginSettings): string | null {
	const words = findWords(text, settings);
	if (words.length === 0) return null;

	const known = new Map<string, CalloutDefinition>();
	for (const def of defs) for (const alias of def.aliases ?? []) known.set(calloutIdentity(alias), def);
	// After the aliases: a callout's own ID is its own, also when it is an alias of another one.
	for (const def of defs) known.set(calloutIdentity(def.id), def);
	const colors = activeMetadataColorEntries(settings);
	const fallback = known.get(calloutIdentity(settings.fallbackCalloutId));

	const lines = words.flatMap((word) => {
		const { token, labels, heading, block, content } = word;
		const def = known.get(calloutIdentity(token.rawId));
		// Without its icon a callout keeps its name, and there is nothing to move.
		const drawsIcon = (def ?? fallback)?.hideIcon !== true;
		const named = drawsIcon ? namedLayoutWords(token.metadata) : [];
		const layout: readonly LayoutWord[] = named.includes("hide-icon") ? ["hide-icon"] : named;
		const uses: CalloutUse[] = [];
		if (heading !== undefined) {
			uses.push(layout.includes("hide-title") ? "heading-untitled" : heading ? "heading" : "heading-name");
		}
		if (block !== undefined) {
			if (hidesTitle(word) && content?.everywhere) {
				uses.push(content.apart ? "block-untitled-apart" : "block-untitled");
			} else uses.push(block ? "block" : "block-name");
		}
		if (uses.length === 0) uses.push("inline");
		const name = calloutTokenLabel(def, token.rawId);
		const address = calloutAddress(def?.id ?? token.rawId, uses, {
			rtl: isRtlText(name),
			layout,
			lineRtl: word.lineRtl ?? isRtlText(name),
			color: resolveMetadataColor(token.metadata, colors)?.key,
		});
		return [...labels.values()].map((label) => `${label}: ${address} ${inQuotes(name)}`);
	});

	const eol = text.includes("\r\n") ? "\r\n" : "\n";
	const closer = CLOSERS.find((mark) => isReadAfter(`${text}${eol}${mark}${eol}${eol}`));
	if (closer) lines.unshift(closer, "");
	const gap = text.endsWith(eol + eol) ? "" : text.endsWith(eol) ? eol : eol + eol;
	return `${text}${gap}${lines.join(eol)}${eol}`;
}
