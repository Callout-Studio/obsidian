/**
 * manager/css/PreviewLayer.ts — a second, tiny stylesheet for the one demo
 * callout a settings window is previewing.
 *
 * Who uses it. `CSSInjector`, which owns one. The palette editor is the case
 * it was made for; the callout editor's draft, which it previews under the
 * reserved placeholder id until Save, is the other.
 *
 * The main idea. The generated stylesheet holds a rule block for every callout
 * in the vault — three quarters of a megabyte for a vault with 750 of them —
 * and writing it is what costs the time: the browser parses all of it, once
 * for every window, the Settings window included, then re-matches the page
 * against it. A colour picker reports a new colour many times a second while
 * it is dragged, and a name is typed a letter at a time; each step used to pay
 * that whole bill to change the rules of one stand-in callout.
 *
 * So that callout's rules live here instead, and the big sheet is left out of
 * it. Dragging then rewrites a few hundred bytes. The big sheet only changes
 * when something else does, which for a demo preview is never: the palette is
 * not applied to the real callouts until the user saves.
 *
 * The layer goes wherever the big sheet goes, because the preview can sit in
 * any window: a sheet of its own in each, adopted right after the big one
 * (`CSSInjector.adoptInto`), so on a tie it wins, as the rules it holds would
 * have if they had stayed in the big sheet.
 */
import { DocumentSheets } from "./documentSheets";

export class PreviewLayer {
	private readonly sheets = new DocumentSheets();
	/** The text installed, or null when the layer is empty. */
	private text: string | null = null;

	/**
	 * The callout id the installed rules are for, or null when the layer is
	 * empty. `CSSInjector` reads it to tell a layer that is already carrying
	 * the demo (a drag step can write just the layer) from one that is not (the
	 * big sheet has to be rewritten once, without the demo's rules in it).
	 */
	owner: string | null = null;

	/** Install `css` as the rules of callout `owner`. Writes nothing when they are already there. */
	write(owner: string, css: string): void {
		this.owner = owner;
		if (css === this.text) return;
		this.sheets.setText(css);
		this.text = css;
	}

	/** Empty the layer until the next {@link write}. */
	clear(): void {
		this.owner = null;
		if (this.text === null) return;
		this.text = null;
		this.sheets.setText("");
	}

	/** Give `doc` the layer's sheet; `CSSInjector.adoptInto` calls it right after the big one's. */
	adoptInto(doc: Document): void {
		this.sheets.adopt(doc);
	}

	forget(doc: Document): void {
		this.sheets.forget(doc);
	}

	/**
	 * Switch the layer off until the returned function runs, as
	 * `CSSInjector.suspendOwnStyles` does for the big sheet: a check that wants
	 * to see the page without this plugin's paint must not leave the preview's.
	 */
	suspend(): () => void {
		return this.sheets.suspend();
	}

	destroy(): void {
		this.owner = null;
		this.text = null;
		this.sheets.destroy();
	}
}
