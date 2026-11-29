/**
 * manager/css/documentSheets.ts — one constructed stylesheet per window, all
 * holding the same text.
 *
 * Obsidian copies the main window's `<style>` elements into every other window
 * — pop-outs, the Settings window, the hidden window a PDF export prints from —
 * but not `adoptedStyleSheets`. So each window gets a sheet of its own, made
 * with that window's own `CSSStyleSheet`: a sheet built in another window's
 * realm cannot be adopted. The windows are met the way
 * `theme/themeCalloutsOff.ts` meets them (see `CSSInjector.adoptInto`).
 *
 * An adopted sheet sorts after every `<style>` and `<link>` in the document, so
 * at equal weight it wins over the theme, as `theme/studioWeight.ts` assumes.
 */
export class DocumentSheets {
	private readonly sheets = new Map<Document, CSSStyleSheet>();
	private text = "";
	private disabled = false;

	/** Give `doc` its sheet, holding the current text. Nothing if it has one already. */
	adopt(doc: Document): void {
		const win = doc.defaultView;
		if (this.sheets.has(doc) || !win || !("adoptedStyleSheets" in doc)) return;
		const sheet = new win.CSSStyleSheet();
		if (this.text) sheet.replaceSync(this.text);
		sheet.disabled = this.disabled;
		try {
			doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
		} catch {
			// The list holds a sheet adopted from a window since closed, and the
			// browser refuses any list that still contains it.
			doc.adoptedStyleSheets = [sheet];
		}
		this.sheets.set(doc, sheet);
	}

	/** Write `text` to every window's sheet. */
	setText(text: string): void {
		this.text = text;
		for (const sheet of this.liveSheets()) sheet.replaceSync(text);
	}

	/** Switch every sheet off until the returned function runs. */
	suspend(): () => void {
		const was = this.disabled;
		this.setDisabled(true);
		return () => this.setDisabled(was);
	}

	/** A window that closed: its document is gone, and so is its sheet. */
	forget(doc: Document): void {
		this.sheets.delete(doc);
	}

	/** Take every sheet out of its window. */
	destroy(): void {
		for (const [doc, sheet] of this.sheets) {
			if (doc.defaultView) doc.adoptedStyleSheets = doc.adoptedStyleSheets.filter((own) => own !== sheet);
		}
		this.sheets.clear();
		this.text = "";
	}

	private setDisabled(disabled: boolean): void {
		this.disabled = disabled;
		for (const sheet of this.liveSheets()) sheet.disabled = disabled;
	}

	/** The sheets of windows still open; a closed one is dropped on the way. */
	private liveSheets(): CSSStyleSheet[] {
		for (const doc of this.sheets.keys()) if (!doc.defaultView) this.sheets.delete(doc);
		return [...this.sheets.values()];
	}
}
