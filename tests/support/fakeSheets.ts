/**
 * tests/support/fakeSheets.ts — the constructed stylesheets the injector
 * writes, for suites that read its CSS back.
 *
 * `CSSInjector` gives every window a sheet of its own (`css/documentSheets.ts`):
 * it builds one with the document's own window's `CSSStyleSheet` and adopts
 * it. A document passed through {@link withSheets} has both, and its sheets
 * record every text they are handed.
 */
export class FakeSheet {
	disabled = false;
	/** Every text `replaceSync` was handed, oldest first. */
	readonly writes: string[] = [];
	get text(): string {
		return this.writes.at(-1) ?? "";
	}
	replaceSync(text: string): void {
		this.writes.push(text);
	}
}

/** What adoption reads of a document. */
export interface SheetDocument {
	adoptedStyleSheets: FakeSheet[];
	defaultView: { CSSStyleSheet: typeof FakeSheet };
}

/** `doc`, given an empty adopted list and a window whose constructor makes {@link FakeSheet}s. */
export function withSheets<T extends object>(doc: T): T & SheetDocument {
	return Object.assign(doc, { adoptedStyleSheets: [] as FakeSheet[], defaultView: { CSSStyleSheet: FakeSheet } });
}
