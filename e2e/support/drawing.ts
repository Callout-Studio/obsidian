/**
 * e2e/support/drawing.ts — the open note as Obsidian draws it, written down as
 * text, so that a story can say in one line what a note should look like.
 *
 * Works in Obsidian's main window, for Reading view and Live Preview alike.
 */
import { browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { type NoteView, openNote } from "./notes";

/**
 * What is on screen in the open note, a line for each paragraph. Text stands as
 * it is read, and a callout stands in angle brackets with what it is:
 *
 *     A <inline note: Note> in a sentence.
 *     <heading example: Plan>
 *     <block tip: Tip> Drink water.
 *     See <link example>Plan
 *
 * After the id come its metadata (`note|pink`), `?` when the plugin does not know
 * the callout, and `(no icon)` when none is drawn. Code stands in backticks, and a
 * formula between dollar signs. An embedded note is there with its own lines.
 */
export async function readDrawing(): Promise<string[]> {
	const lines = ":is(.markdown-preview-sizer > div:not(.mod-ui), .cm-content > :is(.cm-line, .cm-embed-block))";
	return readDrawn(`.workspace-leaf.mod-active ${lines}`);
}

/** Every element of `selector` that is on screen, written down like a line of {@link readDrawing}. */
export async function readDrawn(selector: string): Promise<string[]> {
	return browser.execute((wanted) => {
		const FORMS = {
			".callout": "block",
			".cs-heading-callout": "heading",
			".cs-inline-callout": "inline",
		};

		/** A callout's `id|metadata`, and what is unusual about it. */
		const head = (form: string, element: Element, marks: Element | null): string => {
			const metadata = element.getAttribute("data-callout-metadata");
			const unknown = marks?.matches(".cs-unknown") || element.matches(".cs-unknown") ? "?" : "";
			const icon = marks?.querySelector("svg, .cs-callout-icon, .callout-icon > *") ? "" : " (no icon)";
			return `${form} ${element.getAttribute("data-callout")}${metadata ? `|${metadata}` : ""}${unknown}${icon}`;
		};

		const isDrawn = (element: Element): boolean =>
			!element.matches(
				"svg, img, .cm-fold-indicator, .collapse-indicator, .cs-callout-icon, .callout-icon, .callout-fold, .cs-fold-arrow, .edit-block-button",
			) && element.getClientRects().length > 0;

		const inside = (element: Element): string => Array.from(element.childNodes).map(read).join("");

		const readCallout = (form: string, element: Element): string => {
			if (form === "block") {
				const content = element.querySelector(".callout-content");
				const folded = element.matches(".is-collapsed") ? "folded " : "";
				return `<${folded}${head(form, element, element.querySelector(".callout-title"))}: ${inside(
					element.querySelector(".callout-title-inner")!,
				)}> ${content && isDrawn(content) ? inside(content) : ""}`.trim();
			}
			const marks = form === "heading" ? element.querySelector(".cs-heading-token") : element;
			return `<${head(form, element, marks)}: ${inside(element).trim()}>`;
		};

		const read = (node: Node): string => {
			if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? "").replace(/\s+/g, " ");
			if (!(node instanceof Element) || !isDrawn(node)) return "";
			for (const [selector, form] of Object.entries(FORMS)) {
				if (node.matches(selector)) return readCallout(form, node);
			}
			if (node.matches("code, .cm-inline-code")) return `\`${node.textContent?.trim()}\``;
			if (node.matches(".math")) return "$…$";
			if (node.matches(".cs-ref-token")) return `<${head("link", node, node)}>${inside(node)}`;
			return inside(node);
		};

		const lines = Array.from(document.querySelectorAll(wanted));
		return lines
			.filter((line) => !line.querySelector(".markdown-embed .markdown-preview-sizer"))
			.map((line) => read(line).replace(/\s+/g, " ").trim())
			.filter((line) => line !== "");
	}, selector);
}

/** For each piece of Markdown, how it is drawn: the same in both views, or each on its own. */
export type Drawings = Record<string, string | Record<NoteView, string>>;

/** Open each piece of Markdown as a note, in both views, and check that it is drawn as it says. */
export async function expectDrawings(expected: Drawings): Promise<void> {
	const actual: Drawings = {};
	for (const [markdown, drawing] of Object.entries(expected)) {
		const both = typeof drawing === "string" ? { reading: drawing, "live preview": drawing } : drawing;
		const reading = await drawingOf(markdown, "reading", both.reading);
		const livePreview = await drawingOf(markdown, "live preview", both["live preview"]);
		actual[markdown] = reading === livePreview ? reading : { reading, "live preview": livePreview };
	}
	assert.deepEqual(actual, expected);
}

/** How long a note may take to be drawn. Every wrong drawing in a table costs this once. */
const DRAWING_MS = 2_000;
let notesDrawn = 0;

/** How `markdown` is drawn, once it is as `expected`; what is on screen instead, when it never is. */
async function drawingOf(markdown: string, view: NoteView, expected: string): Promise<string> {
	// The cursor starts in the first line, and shows what it touches as source. The
	// number tells this note from the one that was on screen before it.
	const firstLine = `Note ${++notesDrawn}`;
	// A note of its own each time: Reading view keeps a paragraph whose HTML did not
	// change, and two pieces can differ in a `\\` alone.
	await openNote(`${firstLine}.md`, `${firstLine}\n\n${markdown}\n`, view);
	let drawing = "";
	const isAsExpected = async (): Promise<boolean> => {
		const [first, ...lines] = await readDrawing();
		drawing = first === firstLine ? lines.join("\n") : "(the note before it)";
		return drawing === expected;
	};
	await browser.waitUntil(isAsExpected, { timeout: DRAWING_MS }).catch(() => undefined);
	return drawing;
}
