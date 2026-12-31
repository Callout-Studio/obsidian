/**
 * e2e/support/drawing.ts — the open note as Obsidian draws it, written down as
 * text, so that a story can say in one line what a note should look like.
 *
 * Works in Obsidian's main window, for Reading view and Live Preview alike.
 */
import { browser } from "@wdio/globals";
import { type NoteView, openNote } from "./notes";
import { inMainWindow } from "./settingsScreen";
import { eventuallyEach } from "./story";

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
			// Not instanceof: what the settings show can come from the main window, whose Element is another one.
			if (node.nodeType !== Node.ELEMENT_NODE) return "";
			const element = node as Element;
			if (!isDrawn(element)) return "";
			for (const [selector, form] of Object.entries(FORMS)) {
				if (element.matches(selector)) return readCallout(form, element);
			}
			if (element.matches("code, .cm-inline-code")) return `\`${element.textContent?.trim()}\``;
			if (element.matches(".math")) return "$…$";
			if (element.matches(".cs-ref-token")) return `<${head("link", element, element)}>${inside(element)}`;
			return inside(element);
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
	for (const view of ["reading", "live preview"] as const) {
		const table: Record<string, string> = {};
		for (const [markdown, drawing] of Object.entries(expected)) {
			table[markdown] = typeof drawing === "string" ? drawing : drawing[view];
		}
		await eventuallyEach(table, (markdown) => openDrawing(markdown, view));
	}
}

let notesDrawn = 0;

/** Open `markdown` as a note of its own, and give what reads how it is drawn. */
async function openDrawing(markdown: string, view: NoteView): Promise<() => Promise<string>> {
	// The cursor starts in the first line, and shows what it touches as source. The
	// number tells this note from the one that was on screen before it. It is a new
	// note each time: Reading view keeps a paragraph whose HTML did not change, and
	// two pieces can differ in a backslash alone.
	const firstLine = `Note ${++notesDrawn}`;
	await openNote(`${firstLine}.md`, `${firstLine}\n\n${markdown}\n`, view);
	return async () => {
		const [first, ...lines] = await readDrawing();
		return first === firstLine ? lines.join("\n") : "(the note before it)";
	};
}

/**
 * What the icon of each callout in the note is: a Lucide name, an emoji, or a drawing.
 * On a block callout, Obsidian draws a Lucide icon itself and the plugin's stylesheet
 * draws every other over it.
 */
export const readDrawnIcons = (): Promise<string[]> =>
	inMainWindow(() =>
		browser.execute(() =>
			Array.from(
				document.querySelectorAll(
					".markdown-reading-view :is(.callout, .cs-heading-token, .cs-inline-callout)",
				),
			).map((callout) => {
				const icon = callout.querySelector<HTMLElement>(".callout-icon, .cs-callout-icon");
				if (!icon || getComputedStyle(icon).display === "none") return "none";
				const over = getComputedStyle(icon, "::after");
				if (![over.maskImage, over.backgroundImage].every((image) => ["none", ""].includes(image)))
					return "a drawing";
				// Obsidian puts an empty letter there, to line the icon up with the title.
				const written = over.content.replaceAll(/["\u200b]/g, "");
				if (!["none", "normal", ""].includes(written)) return written;
				const lucide = /lucide-([\w-]+)/.exec(icon.querySelector("svg")?.getAttribute("class") ?? "");
				return lucide?.[1] ?? (icon.textContent?.trim() || "a drawing");
			}),
		),
	);
