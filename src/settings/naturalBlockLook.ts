/**
 * settings/naturalBlockLook.ts — how a block callout is drawn when Callout
 * Studio leaves it alone: how round its corners are, and whether its text
 * starts under the title.
 *
 * Who uses it. The Block callout page (declarative/stylePages.ts), for a
 * setting the user has not chosen (utils/blockStyleChoice.ts), and the settings
 * tab, to know when that page is no longer right (declarative/declarativeSettings.ts).
 *
 * The main idea. That look belongs to Obsidian and the theme, and it is not
 * always the same: Obsidian 1.16 rounds the corners by 8px where earlier
 * versions rounded them by 4, and themes have numbers of their own. So it is not
 * written down in the plugin. It is measured, on a callout drawn out of sight.
 */
import { setIcon } from "obsidian";
import { finishTransitions } from "../manager/theme/finishTransitions";

export interface BlockLook {
	/** The corner rounding, in px. */
	radius: number;
	/** Whether the text starts under the title, not under the icon. */
	aligned: boolean;
}

/** The look, measured only once a page asks for it: most visits to the settings never do. */
export class NaturalBlockLook {
	/** What was measured last; null while no page shows it. */
	private look: BlockLook | null = null;
	private changes = 0;

	constructor(private readonly measure: () => BlockLook) {}

	read(): BlockLook {
		return (this.look ??= this.measure());
	}

	/**
	 * A number that is another one once the look that was read is not what is
	 * drawn any more: another theme, a snippet, the theme's styles switched off.
	 */
	revision(): number {
		const shown = this.look;
		if (shown) {
			const drawn = (this.look = this.measure());
			if (drawn.radius !== shown.radius || drawn.aligned !== shown.aligned) this.changes++;
		}
		return this.changes;
	}

	/** The settings closed: whoever opens them again measures again. */
	forget(): void {
		this.look = null;
	}
}

/** An ID no callout has, so nothing that styles callouts by their IDs reaches this one. */
const NO_ONES_ID = "no-callout-has-this-id";

/**
 * Draw a callout out of sight in `doc`, the window the notes are in, and read
 * its look. It is built here rather than rendered as Markdown, because that
 * takes a moment and the page needs the numbers while it is drawn.
 */
export function measureBlockLook(doc: Document): BlockLook {
	// The class the theme checks draw their callouts under: off the screen
	// (styles.css), and passed over when icons are painted (CSSInjector).
	const host = doc.body.createDiv({ cls: "cs-theme-probe markdown-preview-view", attr: { "aria-hidden": "true" } });
	try {
		const callout = host
			.createDiv({ cls: "markdown-rendered" })
			.createDiv({ cls: "callout", attr: { "data-callout": NO_ONES_ID, dir: "ltr" } });
		const title = callout.createDiv({ cls: "callout-title" });
		const icon = title.createDiv({ cls: "callout-icon" });
		setIcon(icon, "lucide-pencil");
		const name = title.createDiv({ cls: "callout-title-inner", text: NO_ONES_ID });
		const text = callout.createDiv({ cls: "callout-content" }).createEl("p", { text: NO_ONES_ID });
		finishTransitions(host);

		const style = (doc.defaultView ?? window).getComputedStyle(callout);
		// A theme can leave some corners square: the round ones say how round it is.
		const corners = [
			style.borderTopLeftRadius,
			style.borderTopRightRadius,
			style.borderBottomRightRadius,
			style.borderBottomLeftRadius,
		].map((corner) => parseFloat(corner) || 0);
		const fromText = (el: Element): number =>
			Math.abs(el.getBoundingClientRect().left - text.getBoundingClientRect().left);
		return { radius: Math.max(...corners), aligned: fromText(name) < fromText(icon) };
	} finally {
		host.remove();
	}
}
