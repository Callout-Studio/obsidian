/**
 * tests/documentSheets.test.ts — one constructed stylesheet per window.
 *
 * Obsidian copies `<style>` elements into its other windows but not
 * `adoptedStyleSheets`, so the generated CSS reaches a pop-out, the Settings
 * window or the PDF export's window only if this plugin adopts a sheet there
 * itself (`css/documentSheets.ts`), and the windows are met through
 * `windowDocuments.ts`. Pinned here:
 *
 * - every window gets a sheet of its own, made with its own constructor, and
 *   carrying the current text the moment it is met;
 * - a write reaches every window, and a window met twice gets one sheet;
 * - the main sheet comes before the preview layer in every window;
 * - suspending, closing a window and destroying leave nothing behind.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { App, MarkdownPostProcessor } from "obsidian";
import type { Extension } from "@codemirror/state";
import { CalloutRegistry } from "../src/manager/CalloutRegistry";
import { CSSInjector } from "../src/manager/CSSInjector";
import { DocumentSheets } from "../src/manager/css/documentSheets";
import { watchWindowDocuments } from "../src/manager/windowDocuments";
import { definition } from "./support/cssInjectorHarness";
import { FakeSheet, withSheets } from "./support/fakeSheets";

/** A window's document, with a constructor of its own, so realms can be told apart. */
function windowDocument() {
	class OwnSheet extends FakeSheet {}
	// The two reads an injector's pass makes of a document besides its sheets.
	const doc = withSheets({ querySelectorAll: () => [], body: { classList: { contains: () => false } } });
	doc.defaultView = { CSSStyleSheet: OwnSheet };
	return { doc, OwnSheet, asDocument: doc as unknown as Document };
}

/** Close the window: a closed window's document has no `defaultView`. */
function close(doc: { defaultView: unknown }): void {
	doc.defaultView = null;
}

describe("DocumentSheets", () => {
	it("gives each window a sheet made with that window's own constructor", () => {
		const sheets = new DocumentSheets();
		const main = windowDocument();
		const popout = windowDocument();
		sheets.adopt(main.asDocument);
		sheets.adopt(popout.asDocument);
		assert.ok(main.doc.adoptedStyleSheets[0] instanceof main.OwnSheet);
		assert.ok(popout.doc.adoptedStyleSheets[0] instanceof popout.OwnSheet);
	});

	it("writes every window, and a window met later starts with the current text", () => {
		const sheets = new DocumentSheets();
		const main = windowDocument();
		sheets.adopt(main.asDocument);
		sheets.setText(".a{}");
		const popout = windowDocument();
		sheets.adopt(popout.asDocument);
		assert.equal(popout.doc.adoptedStyleSheets[0]?.text, ".a{}");
		sheets.setText(".b{}");
		assert.deepEqual(
			[main, popout].map(({ doc }) => doc.adoptedStyleSheets[0]?.text),
			[".b{}", ".b{}"],
		);
	});

	it("adopts once however often a window is met, and keeps the window's other sheets", () => {
		const sheets = new DocumentSheets();
		const main = windowDocument();
		const theirs = new FakeSheet();
		main.doc.adoptedStyleSheets.push(theirs);
		sheets.adopt(main.asDocument);
		sheets.adopt(main.asDocument);
		assert.equal(main.doc.adoptedStyleSheets.length, 2);
		assert.equal(main.doc.adoptedStyleSheets[0], theirs);
	});

	it("does nothing where adopted sheets do not exist", () => {
		const sheets = new DocumentSheets();
		const old = { defaultView: { CSSStyleSheet: FakeSheet } };
		sheets.adopt(old as unknown as Document);
		sheets.setText(".a{}");
		assert.deepEqual(Object.keys(old), ["defaultView"]);
	});

	it("switches every sheet off until restored", () => {
		const sheets = new DocumentSheets();
		const main = windowDocument();
		const popout = windowDocument();
		sheets.adopt(main.asDocument);
		sheets.adopt(popout.asDocument);
		const restore = sheets.suspend();
		const late = windowDocument();
		sheets.adopt(late.asDocument);
		assert.deepEqual(
			[main, popout, late].map(({ doc }) => doc.adoptedStyleSheets[0]?.disabled),
			[true, true, true],
			"a window met while suspended starts switched off too",
		);
		restore();
		assert.deepEqual(
			[main, popout, late].map(({ doc }) => doc.adoptedStyleSheets[0]?.disabled),
			[false, false, false],
		);
	});

	it("stops writing to a window that closed", () => {
		const sheets = new DocumentSheets();
		const popout = windowDocument();
		sheets.adopt(popout.asDocument);
		const sheet = popout.doc.adoptedStyleSheets[0]!;
		close(popout.doc);
		sheets.setText(".a{}");
		assert.deepEqual(sheet.writes, []);
	});

	it("takes every sheet out of its window on destroy", () => {
		const sheets = new DocumentSheets();
		const main = windowDocument();
		const theirs = new FakeSheet();
		main.doc.adoptedStyleSheets.push(theirs);
		const popout = windowDocument();
		sheets.adopt(main.asDocument);
		sheets.adopt(popout.asDocument);
		sheets.destroy();
		assert.deepEqual(main.doc.adoptedStyleSheets, [theirs]);
		assert.deepEqual(popout.doc.adoptedStyleSheets, []);
	});
});

describe("CSSInjector in more than one window", () => {
	function injector() {
		const main = windowDocument();
		const g = globalThis as Record<string, unknown>;
		const saved = { activeDocument: g.activeDocument, window: g.window };
		g.activeDocument = main.doc;
		g.window = { localStorage: { getItem: () => null, setItem: () => {} } };
		const app = {
			appId: "test-vault",
			workspace: {
				containerEl: { ownerDocument: main.doc },
				iterateAllLeaves: () => {},
				trigger: () => {},
			},
		} as unknown as App;
		const registry = new CalloutRegistry();
		registry.load(null);
		const css = new CSSInjector(app, registry);
		css.adoptInto(main.asDocument);
		return { css, registry, main, restore: () => Object.assign(g, saved) };
	}

	it("gives a window met after the first pass the CSS already written, main sheet before the layer", () => {
		const { css, registry, restore } = injector();
		try {
			registry.add(definition({ id: "mine", colorLight: "#102030", colorDark: "#102030" }));
			css.inject(false);
			const settings = windowDocument();
			css.adoptInto(settings.asDocument);
			const [main, layer] = settings.doc.adoptedStyleSheets;
			assert.match(main?.text ?? "", /#102030/);
			assert.equal(layer?.text, "", "the preview layer, empty, after the main sheet");
		} finally {
			restore();
		}
	});

	it("leaves a closed window's document out of the next pass", () => {
		const { css, registry, restore } = injector();
		try {
			const popout = windowDocument();
			css.adoptInto(popout.asDocument);
			const sheet = popout.doc.adoptedStyleSheets[0]!;
			css.forgetDocument(popout.asDocument);
			registry.add(definition({ id: "mine" }));
			css.inject(false);
			assert.deepEqual(sheet.writes, []);
		} finally {
			restore();
		}
	});
});

describe("watchWindowDocuments", () => {
	function host() {
		const handlers = new Map<string, (...args: unknown[]) => void>();
		const processors: MarkdownPostProcessor[] = [];
		const extensions: Extension[] = [];
		return {
			handlers,
			processors,
			extensions,
			host: {
				app: {
					workspace: {
						on: (name: string, callback: (...args: unknown[]) => void) => {
							handlers.set(name, callback);
							return {};
						},
					},
				} as unknown as App,
				registerEvent: () => {},
				registerMarkdownPostProcessor: (processor: MarkdownPostProcessor) => {
					processors.push(processor);
					return processor;
				},
				registerEditorExtension: (extension: Extension) => void extensions.push(extension),
			},
		};
	}

	it("meets a pop-out as it opens and lets it go as it closes", () => {
		const world = host();
		const met: unknown[] = [];
		const left: unknown[] = [];
		watchWindowDocuments(
			world.host,
			(doc) => met.push(doc),
			(doc) => left.push(doc),
		);
		const popout = { document: {} };
		world.handlers.get("window-open")?.({}, popout);
		world.handlers.get("window-close")?.({}, popout);
		assert.deepEqual(met, [popout.document]);
		assert.deepEqual(left, [popout.document]);
	});

	it("meets the window a callout is drawn in, which no event announces", () => {
		const world = host();
		const met: unknown[] = [];
		const g = globalThis as Record<string, unknown>;
		const saved = g.activeDocument;
		const focused = {};
		g.activeDocument = focused;
		try {
			watchWindowDocuments(
				world.host,
				(doc) => met.push(doc),
				() => {},
			);
			const printWindow = {};
			const section = { ownerDocument: printWindow } as unknown as HTMLElement;
			void world.processors[0]?.(section, {} as never);
			assert.deepEqual(met, [printWindow, focused]);
			assert.equal(world.extensions.length, 1, "and an editor extension for Live Preview");
		} finally {
			g.activeDocument = saved;
		}
	});
});
