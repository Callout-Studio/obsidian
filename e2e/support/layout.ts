/**
 * e2e/support/layout.ts — where the parts of a callout are on screen, written down as
 * text, so that a story can say in one line how a callout is laid out.
 */
import { browser } from "@wdio/globals";
import { type NoteView, openNote } from "./notes";

/**
 * Each callout of the open note, by what is written in its brackets, in the order they
 * stand in. A callout is its icon `◆`, its fold arrow `›` (or `⌄` while it is open), and the
 * words that can be seen, from where the reader starts:
 *
 *     ◆ Title › / ·Text      an icon, the title and the arrow, and the text under the title
 *     Title → ◆ / Text       the icon at the far end, and the text at the callout's edge
 *     ◆ Text… → ›            one line, cut, with the arrow at the far end
 *
 * `/` is a new row, `→` a wide space, and `·` at the start of a row an indent.
 */
export async function readLayouts(): Promise<Record<string, string>> {
	return browser.execute(() => {
		const EDGE = 5;
		const WIDE = 45;
		const CALLOUTS = ".callout, .cs-heading-callout, .cs-inline-callout";
		const WORDS =
			".callout-title-inner, .callout-content, .cs-heading-title, .cs-callout-name, .cs-callout-payload";
		interface Part {
			sign: string;
			box: DOMRect;
		}

		const isSeen = (el: Element): boolean =>
			el.getClientRects().length > 0 && !getComputedStyle(el).clipPath.startsWith("inset");

		/** The first words in `el` that can be seen, and the box of their first line. */
		const words = (el: Element): Part | null => {
			if (!isSeen(el)) return null;
			const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
			while (walker.nextNode()) {
				const text = walker.currentNode;
				if (!text.textContent!.trim() || !isSeen(text.parentElement!)) continue;
				const range = document.createRange();
				range.selectNodeContents(text);
				const box = Array.from(range.getClientRects()).find(({ width }) => width > 1);
				const cut = el.matches(".callout-content") && el.scrollHeight > el.clientHeight + 2 ? "…" : "";
				if (box) return { sign: text.textContent!.trim().split(/\s+/)[0] + cut, box };
			}
			return null;
		};

		const layoutOf = (callout: Element): string => {
			const own = (selector: string): Element[] =>
				Array.from(callout.querySelectorAll(selector)).filter((el) => el.closest(CALLOUTS) === callout);
			const marks = (selector: string, sign: string): Part[] =>
				own(selector)
					.filter(isSeen)
					.map((el) => {
						// An emoji and a picture are drawn over a drawing that is hidden.
						const drawing = el.querySelector("svg");
						const drawn = drawing && isSeen(drawing) ? drawing : el;
						return { sign, box: drawn.getBoundingClientRect() };
					});
			const fold =
				callout.matches(".is-collapsed") || callout.querySelector(".cs-fold-arrow.cs-collapsed") ? "›" : "⌄";
			const parts = [
				...marks(".callout-icon, .cs-callout-icon", "◆"),
				...marks(".callout-fold, .cs-fold-arrow", fold),
				...own(WORDS).flatMap((el) => words(el) ?? []),
			];

			// From the reader's side: a line that is read from the right is turned around.
			const look = getComputedStyle(callout);
			const title = own(".cs-heading-title, .callout-content")[0];
			const rtl =
				look.direction === "rtl" || (title && !callout.matches(".callout") && title.matches(":dir(rtl)"));
			const around = callout.getBoundingClientRect();
			const inner = {
				left: around.left + parseFloat(look.paddingLeft) + parseFloat(look.borderLeftWidth),
				right: around.right - parseFloat(look.paddingRight) - parseFloat(look.borderRightWidth),
			};
			const startOf = ({ box }: Part): number => (rtl ? inner.right - box.right : box.left - inner.left);
			const endOf = (part: Part): number => startOf(part) + part.box.width;
			const middle = ({ box }: Part): number => box.top + box.height / 2;

			const rows: Part[][] = [];
			for (const part of parts.sort((a, b) => middle(a) - middle(b))) {
				const row = rows.at(-1);
				if (row && Math.abs(middle(row[0]!) - middle(part)) < 9) row.push(part);
				else rows.push([part]);
			}
			return rows
				.map((row) => {
					row.sort((a, b) => startOf(a) - startOf(b));
					return row
						.map((part, i) => {
							const gap = i === 0 ? 0 : startOf(part) - endOf(row[i - 1]!);
							const before = i === 0 ? (startOf(part) > EDGE ? "·" : "") : gap > WIDE ? " → " : " ";
							return before + part.sign;
						})
						.join("");
				})
				.join(" / ");
		};

		const callouts = Array.from(document.querySelectorAll(`.workspace-leaf.mod-active :is(${CALLOUTS})`));
		return Object.fromEntries(
			callouts
				.filter((callout) => callout.getClientRects().length > 0)
				.map((callout) => {
					const metadata = callout.getAttribute("data-callout-metadata");
					return [callout.getAttribute("data-callout") + (metadata ? `|${metadata}` : ""), layoutOf(callout)];
				}),
		);
	});
}

let notesLaidOut = 0;

/** Open the callouts as one note. Its first line has the cursor, which would show a callout as source. */
export async function openCallouts(callouts: string[], view: NoteView): Promise<void> {
	await openNote(`Layout ${++notesLaidOut}.md`, `Words above\n\n${callouts.join("\n\n")}\n\nWords below\n`, view);
}
