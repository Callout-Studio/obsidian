/**
 * ui/hiddenTitleTooltip.ts — the title of a callout that shows only its icon, as the
 * tooltip of the icon.
 *
 * Who uses it. `main.ts`, for every window a callout is drawn in.
 *
 * `[!note|hide-title]` is laid out by the stylesheet alone (`css/layoutWordsCSS.ts`), so no
 * element is told that its title is out of sight. This asks the browser instead, when the
 * mouse arrives: one listener for the whole window, whatever is in it. That also keeps
 * it right where the word does nothing, such as a callout with no icon.
 *
 * The tooltip itself is Obsidian's, which looks for one as the mouse enters an element. So
 * the listener hears of that first, in the capture phase.
 */
import { setTooltip } from "obsidian";
import type { Plugin } from "obsidian";
import {
	CSS_CALLOUT_PAYLOAD,
	CSS_HEADING_LINE,
	CSS_HEADING_TITLE,
	CSS_HEADING_TOKEN,
	CSS_INLINE_TOKEN,
	CSS_TOKEN_NAME,
} from "../editor/tokenClasses";

/** What the mouse points at, the callout around it, and the parts that are its title there. */
const PLACES = [
	[`.${CSS_INLINE_TOKEN}`, `.${CSS_INLINE_TOKEN}`, `.${CSS_TOKEN_NAME}, .${CSS_CALLOUT_PAYLOAD}`],
	[
		`.${CSS_HEADING_TOKEN}`,
		`.${CSS_HEADING_LINE}`,
		`.${CSS_HEADING_TOKEN} .${CSS_TOKEN_NAME}, .${CSS_HEADING_TITLE}`,
	],
	[".callout-icon", ".callout-title", ".callout-title-inner"],
] as const;

const isUnseen = (el: Element): boolean => el.win.getComputedStyle(el).clipPath.startsWith("inset(50%");

/** Sooner than on a button, where it only says again what the button shows. */
const DELAY_MS = 300;

export class HiddenTitleTooltip {
	private readonly documents = new WeakSet<Document>();
	private readonly labelled = new WeakSet<Element>();

	constructor(private readonly plugin: Plugin) {}

	/** Start in this window. Costs nothing when it already did. */
	listenIn(doc: Document): void {
		if (this.documents.has(doc)) return;
		this.documents.add(doc);
		const listen = (event: PointerEvent): void => {
			const target = event.targetNode;
			if (target?.instanceOf(Element)) this.label(target);
		};
		this.plugin.registerDomEvent(doc, "pointerover", listen, { capture: true });
	}

	private label(pointedAt: Element): void {
		for (const [mark, callout, title] of PLACES) {
			const el = pointedAt.closest<HTMLElement>(mark);
			if (!el) continue;
			// Live Preview can draw one title in several parts, say with a bold word in it.
			const parts = Array.from(el.closest(callout)?.querySelectorAll(title) ?? []).filter(isUnseen);
			const text = parts.map((part) => part.textContent ?? "").join("");
			if (text.trim()) {
				setTooltip(el, text.trim(), { delay: DELAY_MS });
				this.labelled.add(el);
			} else if (this.labelled.delete(el)) setTooltip(el, "");
			return;
		}
	}
}
