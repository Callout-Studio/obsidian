/**
 * tests/contextMenuResolve.test.ts — turning a right-click into a callout.
 *
 * `resolveContext` is the whole context menu's input. Everything downstream —
 * which items appear, which line they edit, which callout they edit — is
 * decided here, and a wrong answer is not a missing menu but a menu that edits
 * the wrong block. Four things are pinned:
 *
 * - **Resolution order is most-specific-first**, and it is load-bearing rather
 *   than tidy: an inline pill sits *inside* a heading line, which sits inside an
 *   editor, so anything but "inline, then heading, then block" resolves a pill
 *   click to the heading around it.
 * - **The DOM class is never authoritative.** A `.cs-heading-callout` bar whose
 *   source line no longer carries a heading token yields nothing at all, because
 *   the menu would otherwise offer to edit a callout that isn't there.
 * - **Reading view matches in Obsidian's *attribute* space.** `> [!multi word]`
 *   renders as `data-callout="multi-word"`, so a resolver comparing the
 *   attribute against space-form source ids would never match — and the
 *   `id → depth → first` ladder decides which of several candidates wins.
 * - **Quote depth comes from the header prefix**, which is what keeps a click
 *   inside a nested callout from resolving to its parent.
 *
 * The DOM is `tests/support/fakeDom.ts`. The CodeMirror side is reached through
 * `EditorView.findFromDOM`, the public lookup the resolver uses, which this
 * suite answers for the `.cm-editor` elements it builds. The suite therefore
 * depends on CodeMirror's API, not on where a given release hangs its view on
 * the DOM: that was `cmView` up to 6.38 and is `cmTile` from 6.39. Reading
 * view's sections are recorded the way the plugin's post-processor records
 * them, and answer as Obsidian 1.15.1 does: `text` is the WHOLE note.
 */
import assert from "node:assert";
import { describe, it } from "node:test";
// Listed first: importing it installs the DOM globals before anything under
// test loads (see tests/support/fakeDom.ts).
import { asEl, el, fakeDom, type FakeElement } from "./support/fakeDom";
import { asEditor, editor, FakeEditor } from "./support/fakeEditor";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { editorInfoField, MarkdownView } from "obsidian";
import type { MarkdownFileInfo, MarkdownPostProcessorContext, WorkspaceLeaf } from "obsidian";
import {
	CALLOUT_FOLD_MARK_REGEX,
	CALLOUT_HEADER_REGEX,
	findMarkdownViewForTarget,
	resolveContext,
} from "../src/editor/contextmenu/resolve";
import { rememberReadingSection } from "../src/editor/contextmenu/readingSections";

type Plugin = Parameters<typeof resolveContext>[0];
type Context = NonNullable<ReturnType<typeof resolveContext>>;

/* -------------------------------------------------------------------------- */
/* Harness                                                                    */
/* -------------------------------------------------------------------------- */

/** The note every view in this suite shows. */
const NOTE_PATH = "note.md";

/** A rendered section's lines; `null` for a section that cannot say. */
type SectionRange = { lineStart: number; lineEnd: number } | null;

interface ViewSpec {
	containerEl: FakeElement;
	editor: FakeEditor;
	/** The preview container sections are looked up within. */
	previewEl?: FakeElement;
	/**
	 * Reading view's sections, keyed by the element their post-processor was
	 * given. Each answers as Obsidian does: `text` is the WHOLE note.
	 */
	sections?: Map<FakeElement, SectionRange>;
	/** The note the sections were rendered from, when not this view's own. */
	sourcePath?: string;
}

/** Record reading-view sections the way the plugin's post-processor does. */
function rememberSections(ed: FakeEditor, sections: Map<FakeElement, SectionRange>, sourcePath = NOTE_PATH): void {
	for (const [element, range] of sections) {
		const ctx = {
			sourcePath,
			getSectionInfo: () => (range ? { ...range, text: ed.getValue() } : null),
		} as unknown as MarkdownPostProcessorContext;
		rememberReadingSection(element as unknown as HTMLElement, ctx);
	}
}

/** A `MarkdownView` carrying exactly the fields the resolver reads. */
function view(spec: ViewSpec): MarkdownView {
	const previewEl = spec.previewEl ?? spec.containerEl;
	rememberSections(spec.editor, spec.sections ?? new Map<FakeElement, SectionRange>(), spec.sourcePath);
	// The leaf is never read; only `instanceof MarkdownView` is.
	return Object.assign(new MarkdownView(undefined as unknown as WorkspaceLeaf), {
		containerEl: spec.containerEl,
		editor: asEditor(spec.editor),
		file: { path: NOTE_PATH },
		previewMode: { containerEl: previewEl },
	});
}

/** A plugin whose only workspace is the markdown leaves handed in. */
function plugin(...views: unknown[]): Plugin {
	return {
		app: {
			workspace: {
				getLeavesOfType: (type: string) => (type === "markdown" ? views.map((v) => ({ view: v })) : []),
			},
		},
	} as unknown as Plugin;
}

/** A pointer context over an element; coordinates default to the origin. */
function trigger(
	targetEl: FakeElement,
	coords: { x: number; y: number } = { x: 0, y: 0 },
): Parameters<typeof resolveContext>[1] {
	return {
		targetEl: asEl(targetEl),
		clientX: coords.x,
		clientY: coords.y,
		timestamp: 0,
		ownerDocument: fakeDom.document as unknown as Document,
	};
}

/** The fake CodeMirror views, by the `.cm-editor` element each one belongs to. */
const editorViews = new WeakMap<object, EditorView>();
// Each suite is bundled and run on its own (scripts/run-tests.mjs), so this
// answers for this file only.
EditorView.findFromDOM = (dom) => editorViews.get(dom) ?? null;

/**
 * Attach a fake CodeMirror view to a `.cm-editor` element. It carries the
 * members the resolver reads: the two position lookups, `contentDOM` (the
 * `.cm-editor` itself unless a case says otherwise) and a real state whose
 * `editorInfoField` names the Obsidian editor, when the case gives one.
 */
function attachEditorView(
	cmEditor: FakeElement,
	impl: {
		posAtDOM?: (element: unknown) => number;
		posAtCoords?: (coords: { x: number; y: number }, precise?: false) => number | null;
		editor?: FakeEditor;
		contentDOM?: FakeElement;
	},
): void {
	const ed = impl.editor;
	const info = ed ? [editorInfoField.init(() => ({ editor: asEditor(ed) }) as MarkdownFileInfo)] : [];
	editorViews.set(cmEditor, {
		posAtDOM: impl.posAtDOM,
		posAtCoords: impl.posAtCoords,
		contentDOM: impl.contentDOM ?? cmEditor,
		state: EditorState.create({ extensions: info }),
	} as unknown as EditorView);
}

/* -------------------------------------------------------------------------- */
/* 103 — the two header regexes                                               */
/* -------------------------------------------------------------------------- */

describe("CALLOUT_HEADER_REGEX", () => {
	const parse = (line: string): [string, string] | null => {
		const m = CALLOUT_HEADER_REGEX.exec(line);
		return m && m[1] !== undefined && m[2] !== undefined ? [m[1], m[2]] : null;
	};

	it("captures the quote prefix and the raw id at every nesting depth", () => {
		assert.deepStrictEqual(parse("> [!note]"), ["> ", "note"]);
		assert.deepStrictEqual(parse(">> [!note]"), [">> ", "note"]);
		assert.deepStrictEqual(parse("> > [!note]"), ["> > ", "note"]);
		assert.deepStrictEqual(parse(">>> [!note]"), [">>> ", "note"]);
	});

	it("tolerates a missing space after the marker", () => {
		assert.deepStrictEqual(parse(">[!note]"), [">", "note"]);
		assert.deepStrictEqual(parse(">>[!note]"), [">>", "note"]);
	});

	it("tolerates leading indentation, spaces or tabs", () => {
		assert.deepStrictEqual(parse("  > [!note]"), ["  > ", "note"]);
		assert.deepStrictEqual(parse("\t> [!note]"), ["\t> ", "note"]);
	});

	it("keeps the fold mark and the title out of the id", () => {
		assert.deepStrictEqual(parse("> [!note]- Folded"), ["> ", "note"]);
		assert.deepStrictEqual(parse("> [!note]+ Open"), ["> ", "note"]);
		assert.deepStrictEqual(parse("> [!note] A title"), ["> ", "note"]);
	});

	it("captures the metadata as part of the raw id, leaving the split to the caller", () => {
		// `normalizeCalloutId` is what drops it — one funnel, not one per site.
		assert.deepStrictEqual(parse("> [!note|purple]"), ["> ", "note|purple"]);
	});

	it("stops at the FIRST closing bracket", () => {
		assert.deepStrictEqual(parse("> [!a]b]"), ["> ", "a"]);
	});

	it("refuses a line that is not a blockquote header", () => {
		assert.strictEqual(parse("[!note]"), null, "no quote marker");
		assert.strictEqual(parse("text > [!note]"), null, "not anchored at start");
		assert.strictEqual(parse("> - [!note]"), null, "a list item, not a header");
		assert.strictEqual(parse("> []"), null, "no bang");
		assert.strictEqual(parse("> [!]"), null, "empty id");
		assert.strictEqual(parse("## [!note]"), null, "a heading callout");
		assert.strictEqual(parse("plain text"), null);
	});
});

describe("CALLOUT_FOLD_MARK_REGEX", () => {
	// items.ts reads group 3 as `match?.[3] ?? ""`, so "no mark" must be
	// undefined rather than an empty capture that swallows the `??`.
	const mark = (line: string): string | undefined => CALLOUT_FOLD_MARK_REGEX.exec(line)?.[3];

	it("reports the fold mark when there is one", () => {
		assert.strictEqual(mark("> [!note]-"), "-");
		assert.strictEqual(mark("> [!note]+"), "+");
		assert.strictEqual(mark("> [!note]- With a title"), "-");
		assert.strictEqual(mark("> [!note]+With no space"), "+");
		assert.strictEqual(mark(">> [!note]-"), "-");
	});

	it("reports undefined when there is none", () => {
		assert.strictEqual(mark("> [!note]"), undefined);
		assert.strictEqual(mark("> [!note] Title"), undefined);
		assert.strictEqual(mark("> [!note] - not a mark"), undefined);
	});

	it("matches the header half exactly as CALLOUT_HEADER_REGEX does", () => {
		// The two are used interchangeably on the same line; a divergence would
		// mean the fold toggle and the resolver disagreed about what a header is.
		for (const line of [
			"> [!note]",
			">> [!warning] Title",
			"  > [!tip]- Folded",
			"> [!note|purple]",
			"plain text",
			"> - [!note]",
		]) {
			const header = CALLOUT_HEADER_REGEX.exec(line);
			const fold = CALLOUT_FOLD_MARK_REGEX.exec(line);
			assert.strictEqual(!!header, !!fold, line);
			if (header && fold) {
				assert.strictEqual(fold[1], header[1], line);
				assert.strictEqual(fold[2], header[2], line);
			}
		}
	});
});

/* -------------------------------------------------------------------------- */
/* 105 — findMarkdownViewForTarget                                            */
/* -------------------------------------------------------------------------- */

describe("findMarkdownViewForTarget", () => {
	it("returns the view whose container holds the element", () => {
		const target = el({ tag: "span" });
		const container = el({ children: [target] });
		const v = view({ containerEl: container, editor: editor("") });

		assert.strictEqual(findMarkdownViewForTarget(plugin(v), asEl(target)), v);
	});

	it("picks the right one out of several open leaves", () => {
		const target = el({ tag: "span" });
		const other = view({ containerEl: el({}), editor: editor("") });
		const mine = view({
			containerEl: el({ children: [target] }),
			editor: editor(""),
		});

		assert.strictEqual(findMarkdownViewForTarget(plugin(other, mine), asEl(target)), mine);
	});

	it("ignores a leaf whose view is not a MarkdownView", () => {
		// A canvas or graph leaf can contain a right-clicked element too; it just
		// has no editor behind it.
		const target = el({ tag: "span" });
		const container = el({ children: [target] });
		const notMarkdown = { containerEl: container };

		assert.strictEqual(findMarkdownViewForTarget(plugin(notMarkdown), asEl(target)), null);
	});

	it("returns null for an element no open view contains", () => {
		const v = view({ containerEl: el({}), editor: editor("") });
		assert.strictEqual(findMarkdownViewForTarget(plugin(v), asEl(el({ tag: "span" }))), null);
	});

	it("counts the container itself as containing the element", () => {
		const container = el({});
		const v = view({ containerEl: container, editor: editor("") });
		assert.strictEqual(findMarkdownViewForTarget(plugin(v), asEl(container)), v);
	});
});

/* -------------------------------------------------------------------------- */
/* 102 — inline pills                                                          */
/* -------------------------------------------------------------------------- */

describe("resolveContext — inline pill", () => {
	/** A pill in a reading-view container, plus the plugin around it. */
	function inlineCase(calloutId: string, extra: FakeElement[] = []) {
		const label = el({ tag: "span", text: "Tip" });
		const pill = el({
			tag: "span",
			cls: "cs-inline-callout",
			attrs: { "data-callout": calloutId },
			children: [label, ...extra],
		});
		const container = el({ children: [el({ children: [pill] })] });
		const v = view({ containerEl: container, editor: editor("text") });
		return { label, pill, container, plugin: plugin(v), view: v };
	}

	it("resolves the pill under the pointer, in reading view", () => {
		const c = inlineCase("tip");
		const result = resolveContext(c.plugin, trigger(c.label));

		assert.ok(result);
		assert.strictEqual(result.role, "inline");
		assert.strictEqual(result.id, "tip");
		assert.strictEqual(result.surface, "reading");
		assert.strictEqual(result.view, c.view);
	});

	it("normalizes the attribute it reads", () => {
		const c = inlineCase("  Multi   Word  ");
		const result = resolveContext(c.plugin, trigger(c.pill));

		assert.strictEqual(result?.id, "multi word");
	});

	it("drops the metadata half of a piped attribute", () => {
		const c = inlineCase("note|purple");
		assert.strictEqual(resolveContext(c.plugin, trigger(c.pill))?.id, "note");
	});

	it("refuses a pill whose attribute names nothing", () => {
		const c = inlineCase("   ");
		assert.strictEqual(resolveContext(c.plugin, trigger(c.pill)), null);
	});

	it("leaves a link inside a content pill to Obsidian's own link menu", () => {
		// `[!warning]{see [docs](url)}` holds the user's markdown. This resolver
		// runs first, so without the guard a right-click on that link would open
		// the callout menu instead.
		const linkText = el({ tag: "span", text: "docs" });
		const link = el({ tag: "a", children: [linkText] });
		const c = inlineCase("warning", [link]);

		assert.strictEqual(resolveContext(c.plugin, trigger(link)), null);
		assert.strictEqual(resolveContext(c.plugin, trigger(linkText)), null);
		// …while the pill's own chrome still resolves.
		assert.strictEqual(resolveContext(c.plugin, trigger(c.label))?.role, "inline");
	});

	it("returns nothing when no open view contains the pill", () => {
		const c = inlineCase("tip");
		assert.strictEqual(resolveContext(plugin(), trigger(c.label)), null);
	});

	it("reports the surface it was clicked on", () => {
		const pill = el({
			tag: "span",
			cls: "cs-inline-callout",
			attrs: { "data-callout": "tip" },
		});
		const cmEditor = el({ cls: "cm-editor", children: [pill] });

		const sourceContainer = el({
			children: [el({ cls: "markdown-source-view", children: [cmEditor] })],
		});
		const sourceView = view({
			containerEl: sourceContainer,
			editor: editor(""),
		});
		assert.strictEqual(resolveContext(plugin(sourceView), trigger(pill))?.surface, "source");

		const lpPill = el({
			tag: "span",
			cls: "cs-inline-callout",
			attrs: { "data-callout": "tip" },
		});
		const lpContainer = el({
			children: [
				el({
					cls: "markdown-source-view is-live-preview",
					children: [el({ cls: "cm-editor", children: [lpPill] })],
				}),
			],
		});
		const lpView = view({ containerEl: lpContainer, editor: editor("") });
		assert.strictEqual(resolveContext(plugin(lpView), trigger(lpPill))?.surface, "live-preview");
	});
});

/* -------------------------------------------------------------------------- */
/* 102 — heading callouts                                                      */
/* -------------------------------------------------------------------------- */

describe("resolveContext — heading callout, reading view", () => {
	function headingCase(source: string, lineStart: number) {
		const token = el({ tag: "span", cls: "cs-heading-token" });
		const title = el({ tag: "span", text: "Title" });
		const bar = el({
			tag: "h2",
			cls: "cs-heading-callout",
			children: [token, title],
		});
		const preview = el({ children: [bar] });
		const container = el({ children: [preview] });
		const sections = new Map([[bar, { lineStart, lineEnd: lineStart }]]);
		const v = view({
			containerEl: container,
			editor: editor(source),
			previewEl: preview,
			sections,
		});
		return { token, title, bar, plugin: plugin(v), view: v };
	}

	it("resolves the heading line, level and id from the source", () => {
		const c = headingCase("intro\n## [!tip] Title\nbody", 1);
		const result = resolveContext(c.plugin, trigger(c.token));

		assert.ok(result);
		assert.strictEqual(result.role, "heading");
		if (result.role !== "heading") return;
		assert.strictEqual(result.id, "tip");
		assert.strictEqual(result.headingLine, 1);
		assert.strictEqual(result.headingLevel, 2);
		assert.strictEqual(result.surface, "reading");
	});

	it("matches the bar itself as well as the token inside it", () => {
		const c = headingCase("## [!tip] Title", 0);
		assert.strictEqual(resolveContext(c.plugin, trigger(c.bar))?.role, "heading");
		assert.strictEqual(resolveContext(c.plugin, trigger(c.title))?.role, "heading");
	});

	it("reads the level off the source, not off the tag name", () => {
		const c = headingCase("###### [!tip] Deep", 0);
		const result = resolveContext(c.plugin, trigger(c.token));

		assert.strictEqual(result?.role === "heading" && result.headingLevel, 6);
	});

	it("re-verifies against the source: a stale bar resolves to nothing", () => {
		// The DOM class alone is not authoritative — the line may have been
		// edited out from under a bar that has not been repainted yet.
		const c = headingCase("just a plain paragraph", 0);
		assert.strictEqual(resolveContext(c.plugin, trigger(c.token)), null);
	});

	it("refuses a line whose only token is a block callout", () => {
		const c = headingCase("> [!tip] Not a heading", 0);
		assert.strictEqual(resolveContext(c.plugin, trigger(c.token)), null);
	});

	it("walks up until some ancestor answers with a section", () => {
		// A post-processor is handed the rendered *block*, which may be several
		// levels above the element under the pointer.
		const token = el({ tag: "span", cls: "cs-heading-token" });
		const bar = el({ tag: "h2", cls: "cs-heading-callout", children: [token] });
		const block = el({ children: [bar] });
		const preview = el({ children: [block] });
		const container = el({ children: [preview] });
		const v = view({
			containerEl: container,
			editor: editor("## [!tip] Title"),
			previewEl: preview,
			sections: new Map([[block, { lineStart: 0, lineEnd: 0 }]]),
		});

		assert.strictEqual(resolveContext(plugin(v), trigger(token))?.role, "heading");
	});

	it("gives up when nothing up the chain was rendered by a post-processor", () => {
		// A section drawn before the plugin loaded, say.
		const token = el({ tag: "span", cls: "cs-heading-token" });
		const bar = el({ tag: "h2", cls: "cs-heading-callout", children: [token] });
		const preview = el({ children: [bar] });
		const v = view({
			containerEl: el({ children: [preview] }),
			editor: editor("## [!tip] Title"),
			previewEl: preview,
		});
		assert.strictEqual(resolveContext(plugin(v), trigger(token)), null);
	});

	it("refuses a heading rendered from another note — an embed", () => {
		// Its line number is the embedded note's, and every action would write
		// it into this view's editor.
		const token = el({ tag: "span", cls: "cs-heading-token" });
		const bar = el({ tag: "h2", cls: "cs-heading-callout", children: [token] });
		const preview = el({ children: [bar] });
		const v = view({
			containerEl: el({ children: [preview] }),
			editor: editor("## [!tip] Title"),
			previewEl: preview,
			sections: new Map([[bar, { lineStart: 0, lineEnd: 0 }]]),
			sourcePath: "other.md",
		});
		assert.strictEqual(resolveContext(plugin(v), trigger(token)), null);
	});

	it("drops the metadata from the resolved id", () => {
		const c = headingCase("## [!tip|purple] Title", 0);
		assert.strictEqual(resolveContext(c.plugin, trigger(c.token))?.id, "tip");
	});
});

describe("resolveContext — heading callout, live preview", () => {
	function lpHeadingCase(source: string, posAt: { atDOM?: number; atCoords?: number | null }) {
		const token = el({ tag: "span", cls: "cs-heading-token" });
		const bar = el({ cls: "cs-heading-callout cm-line", children: [token] });
		const cmEditor = el({ cls: "cm-editor", children: [bar] });
		const container = el({
			children: [
				el({
					cls: "markdown-source-view is-live-preview",
					children: [cmEditor],
				}),
			],
		});
		attachEditorView(cmEditor, {
			posAtDOM: () => {
				if (posAt.atDOM === undefined) throw new Error("detached");
				return posAt.atDOM;
			},
			posAtCoords: () => posAt.atCoords ?? null,
		});
		const v = view({ containerEl: container, editor: editor(source) });
		return { token, bar, plugin: plugin(v) };
	}

	it("names the heading line from the element's own position, not the pointer's", () => {
		// The bar's padding bands and its empty tail are inside the element but
		// outside any text row, where posAtCoords answers null and the `, false`
		// fallback snaps to a NEIGHBOURING line — which is why right-click only
		// ever worked when it landed exactly on the heading's text.
		const source = "intro\n## [!tip] Title\nbody";
		const c = lpHeadingCase(source, {
			atDOM: source.indexOf("## [!tip]"),
			atCoords: 0,
		});
		const result = resolveContext(c.plugin, trigger(c.token, { x: 5, y: 5 }));

		assert.ok(result);
		assert.strictEqual(result.role, "heading");
		if (result.role !== "heading") return;
		assert.strictEqual(result.headingLine, 1);
		assert.strictEqual(result.surface, "live-preview");
	});

	it("falls back to the pointer when the element has left the view", () => {
		const source = "intro\n## [!tip] Title";
		const c = lpHeadingCase(source, {
			atDOM: undefined, // posAtDOM throws
			atCoords: source.indexOf("## [!tip]"),
		});
		const result = resolveContext(c.plugin, trigger(c.token, { x: 5, y: 5 }));

		assert.strictEqual(result?.role === "heading" && result.headingLine, 1);
	});

	it("gives up when neither lookup can place the element", () => {
		const c = lpHeadingCase("## [!tip] Title", {
			atDOM: undefined,
			atCoords: null,
		});
		assert.strictEqual(resolveContext(c.plugin, trigger(c.token)), null);
	});
});

/* -------------------------------------------------------------------------- */
/* 102 — block callouts, live preview widget                                   */
/* -------------------------------------------------------------------------- */

describe("resolveContext — native callout widget", () => {
	/**
	 * One `.cm-callout` widget starting at `start`. `rendered` lists the
	 * rendered callouts around the clicked element, outermost first — Obsidian
	 * draws a whole callout, nested ones included, inside the one widget. With
	 * none, the click lands on the widget's own chrome.
	 */
	function widgetCase(source: string, start: number, opts: { live?: boolean; rendered?: string[] } = {}) {
		const { live = true, rendered = [] } = opts;
		const target = el({ tag: "span", text: "body" });
		let inner = target;
		for (const id of [...rendered].reverse()) {
			inner = el({ cls: "callout", attrs: { "data-callout": id }, children: [inner] });
		}
		const widgetEl = el({ cls: "cm-callout", children: [inner] });
		const ed = editor(source);
		const cmEditor = el({ cls: "cm-editor", children: [widgetEl] });
		// CodeMirror answers posAtDOM for any node inside a block widget with
		// the widget's own start; anything else here would be a test bug.
		const posAtDOM = (node: unknown): number => {
			if (!widgetEl.contains(node as FakeElement)) throw new Error("not in the widget");
			return start;
		};
		attachEditorView(cmEditor, { editor: ed, posAtDOM });
		const surfaceEl = el({
			cls: live ? "markdown-source-view is-live-preview" : "markdown-source-view",
			children: [cmEditor],
		});
		const container = el({ children: [surfaceEl] });
		const v = view({ containerEl: container, editor: ed });
		return { target, widgetEl, cmEditor, container, posAtDOM, editor: ed, plugin: plugin(v), view: v };
	}

	it("reads the header line off the widget's own position", () => {
		const source = "intro\n> [!warning] Careful\n> body";
		const c = widgetCase(source, source.indexOf("> [!warning]"));
		const result = resolveContext(c.plugin, trigger(c.target));

		assert.ok(result);
		assert.strictEqual(result.role, "regular");
		if (result.role !== "regular") return;
		assert.strictEqual(result.id, "warning");
		assert.strictEqual(result.callout.headerLine, 1);
		assert.strictEqual(result.callout.prefix, "> ");
		assert.strictEqual(result.callout.quoteDepth, 1);
		assert.strictEqual(result.surface, "live-preview");
	});

	describe("a nested callout, drawn inside its parent's widget", () => {
		// The widget starts on the OUTER header whichever callout was clicked,
		// so the rendered callout under the pointer has to pick the line.
		const source = "> [!note] Outer\n> > [!warning] Inner\n> > inner body\n>\n> outer tail\n\nafter";

		it("resolves a click inside the inner callout to the inner header", () => {
			const c = widgetCase(source, 0, { rendered: ["note", "warning"] });
			const result = resolveContext(c.plugin, trigger(c.target));

			assert.strictEqual(result?.id, "warning");
			assert.strictEqual(result?.role === "regular" && result.callout.headerLine, 1);
			assert.strictEqual(result?.role === "regular" && result.callout.quoteDepth, 2);
		});

		it("resolves a click in the parent's own text, below the child, to the parent", () => {
			// Walking up from the pointer's line would meet the child's header
			// first here; the rendered element does not.
			const c = widgetCase(source, 0, { rendered: ["note"] });
			const result = resolveContext(c.plugin, trigger(c.target));

			assert.strictEqual(result?.id, "note");
			assert.strictEqual(result?.role === "regular" && result.callout.headerLine, 0);
		});

		it("tells a child from a parent of the same type by depth", () => {
			const same = "> [!note] Outer\n> > [!note] Inner";
			const inner = widgetCase(same, 0, { rendered: ["note", "note"] });
			const outer = widgetCase(same, 0, { rendered: ["note"] });

			const innerResult = resolveContext(inner.plugin, trigger(inner.target));
			const outerResult = resolveContext(outer.plugin, trigger(outer.target));
			assert.strictEqual(innerResult?.role === "regular" && innerResult.callout.headerLine, 1);
			assert.strictEqual(outerResult?.role === "regular" && outerResult.callout.headerLine, 0);
		});

		it("counts depth from the widget's own header, not from the page", () => {
			// A callout in an editor that itself sits inside a rendered callout
			// (an embed): the enclosing one must not shift the depth, or this
			// click on the parent would land on its same-type child.
			const c = widgetCase("> [!note] Outer\n> > [!note] Inner", 0, { rendered: ["note"] });
			el({ cls: "callout", attrs: { "data-callout": "note" }, children: [c.container] });
			const result = resolveContext(c.plugin, trigger(c.target));
			assert.strictEqual(result?.role === "regular" && result.callout.headerLine, 0);
		});

		it("gives a click on the widget's chrome to the outer callout", () => {
			const c = widgetCase(source, 0);
			assert.strictEqual(resolveContext(c.plugin, trigger(c.target))?.id, "note");
		});

		it("only reads the widget's own lines, not a callout after it", () => {
			const twoBlocks = "> [!note] First\n> body\n\n> [!warning] Second";
			const c = widgetCase(twoBlocks, 0, { rendered: ["warning"] });
			// No `warning` in this widget: the ladder ends at its first callout.
			assert.strictEqual(resolveContext(c.plugin, trigger(c.target))?.id, "note");
		});

		it("tells two same-type siblings apart by their order", () => {
			// Same id, same depth: only their place among look-alikes differs,
			// and document order is source order.
			const siblings = "> [!note] Outer\n> > [!tip] A\n> > a\n>\n> > [!tip] B\n> > b";
			const inA = el({ tag: "span", text: "a" });
			const inB = el({ tag: "span", text: "b" });
			const tip = (child: FakeElement) =>
				el({ cls: "callout", attrs: { "data-callout": "tip" }, children: [child] });
			const outer = el({ cls: "callout", attrs: { "data-callout": "note" }, children: [tip(inA), tip(inB)] });
			const cmEditor = el({ cls: "cm-editor", children: [el({ cls: "cm-callout", children: [outer] })] });
			const ed = editor(siblings);
			attachEditorView(cmEditor, { editor: ed, posAtDOM: () => 0 });
			el({ cls: "markdown-source-view is-live-preview", children: [cmEditor] });

			const lineOf = (target: FakeElement) => {
				const result = resolveContext(plugin(), trigger(target));
				return result?.role === "regular" ? result.callout.headerLine : null;
			};
			assert.strictEqual(lineOf(inA), 1);
			assert.strictEqual(lineOf(inB), 4);
		});
	});

	it("reports source mode when the editor is not in Live Preview", () => {
		const c = widgetCase("> [!note] N", 0, { live: false });
		assert.strictEqual(resolveContext(c.plugin, trigger(c.target))?.surface, "source");
	});

	it("resolves even when no markdown leaf holds the element", () => {
		// The editor comes from the CodeMirror state's editorInfoField, so a
		// canvas card or an editable transclusion still resolves — with
		// `view: null`.
		const c = widgetCase("> [!note] N", 0);
		const result = resolveContext(plugin(), trigger(c.target));

		assert.ok(result);
		assert.strictEqual(result.view, null);
		assert.strictEqual(result.id, "note");
		assert.strictEqual(result.editor, asEditor(c.editor));
	});

	it("stands down when no CodeMirror view answers for the editor element", () => {
		const c = widgetCase("> [!note] N", 0);
		editorViews.delete(c.cmEditor);
		assert.strictEqual(resolveContext(plugin(), trigger(c.target)), null);
	});

	it("stands down when the view names no Obsidian editor", () => {
		const c = widgetCase("> [!note] N", 0);
		attachEditorView(c.cmEditor, { posAtDOM: c.posAtDOM });
		assert.strictEqual(resolveContext(plugin(), trigger(c.target)), null);
	});

	it("stands down when the widget is no longer in the editor's content", () => {
		// posAtDOM answers 0 or the doc's end for a node outside the content
		// instead of throwing, which on a callout at line 0 would look right.
		const c = widgetCase("> [!note] N", 0);
		attachEditorView(c.cmEditor, { editor: c.editor, posAtDOM: () => 0, contentDOM: el({}) });
		assert.strictEqual(resolveContext(plugin(), trigger(c.target)), null);
	});

	it("stands down when the line at the offset is not a header", () => {
		const c = widgetCase("plain paragraph", 0);
		assert.strictEqual(resolveContext(plugin(), trigger(c.target)), null);
	});
});

/* -------------------------------------------------------------------------- */
/* 102 — block callouts, editor coordinates                                    */
/* -------------------------------------------------------------------------- */

describe("resolveContext — editor coordinates", () => {
	function coordCase(source: string, offset: number | null, precise = true) {
		const target = el({ tag: "span", cls: "cm-line" });
		const cmEditor = el({ cls: "cm-editor", children: [target] });
		const container = el({
			children: [el({ cls: "markdown-source-view", children: [cmEditor] })],
		});
		attachEditorView(cmEditor, {
			posAtCoords: (_coords, exact) => (exact === false ? offset : precise ? offset : null),
		});
		const v = view({ containerEl: container, editor: editor(source) });
		return { target, plugin: plugin(v) };
	}

	it("walks up from the clicked line to the callout header above it", () => {
		const source = "> [!warning] Careful\n> body\n> more";
		const c = coordCase(source, source.indexOf("> more"));
		const result = resolveContext(c.plugin, trigger(c.target));

		assert.ok(result);
		assert.strictEqual(result.role, "regular");
		if (result.role !== "regular") return;
		assert.strictEqual(result.id, "warning");
		assert.strictEqual(result.callout.headerLine, 0);
		assert.strictEqual(result.callout.quoteDepth, 1);
	});

	it("stops at the first non-quote line above the click", () => {
		const source = "> [!warning] Careful\nplain\n> orphan quote";
		const c = coordCase(source, source.indexOf("> orphan"));
		assert.strictEqual(resolveContext(c.plugin, trigger(c.target)), null);
	});

	it("stops at the innermost header, not the outermost", () => {
		const source = "> [!note] Outer\n> > [!warning] Inner\n> > body";
		const c = coordCase(source, source.indexOf("> > body"));
		const result = resolveContext(c.plugin, trigger(c.target));

		assert.strictEqual(result?.id, "warning");
		assert.strictEqual(result?.role === "regular" && result.callout.quoteDepth, 2);
	});

	describe("nested callouts, by which blockquote the line is in", () => {
		/** The header line a click on `clicked` resolves to. */
		const headerFor = (source: string, clicked: string): number | null => {
			const c = coordCase(source, source.indexOf(clicked));
			const result = resolveContext(c.plugin, trigger(c.target));
			return result?.role === "regular" ? result.callout.headerLine : null;
		};
		const nested = "> [!note] Outer\n> > [!tip] Inner\n> > inner body";

		it("gives the parent's text below a closed child to the parent", () => {
			// The nearest header above is the child's, which ended at the `>`.
			assert.strictEqual(headerFor(`${nested}\n>\n> outer tail`, "> outer tail"), 0);
		});

		it("gives a lazy line straight after the child's text to the child", () => {
			// CommonMark lazy continuation: Obsidian renders it inside the tip.
			assert.strictEqual(headerFor(`${nested}\n> lazy line`, "> lazy line"), 1);
		});

		it("gives a plain quote opened after the child ended to the parent", () => {
			// Two markers, like the child's lines, but the `>` between closed it.
			assert.strictEqual(headerFor(`${nested}\n>\n> > plain quote`, "> > plain quote"), 0);
		});

		it("skips a `[!x]` that only continues a paragraph", () => {
			const source = "> [!note] Outer\n> text\n> [!tip] still text";
			assert.strictEqual(headerFor(source, "> [!tip] still"), 0);
		});

		it("skips a `[!x]` inside a fenced code block", () => {
			const source = "> [!note] Outer\n> ```\n> [!tip] code\n> ```\n> after";
			assert.strictEqual(headerFor(source, "> after"), 0);
			assert.strictEqual(headerFor(source, "> [!tip] code"), 0);
		});
	});

	it("falls back to the imprecise lookup when the exact one misses", () => {
		const source = "> [!warning] Careful";
		const c = coordCase(source, 0, false);
		assert.strictEqual(resolveContext(c.plugin, trigger(c.target))?.id, "warning");
	});

	it("gives up when neither lookup places the pointer", () => {
		const c = coordCase("> [!warning] Careful", null);
		assert.strictEqual(resolveContext(c.plugin, trigger(c.target)), null);
	});
});

/* -------------------------------------------------------------------------- */
/* 102 — block callouts, reading view                                          */
/* -------------------------------------------------------------------------- */

describe("resolveContext — reading view", () => {
	/**
	 * A rendered callout inside the section element Obsidian hands its
	 * post-processors (`div.el-div`), in a note whose whole source is `note`.
	 * `nesting` lists the callouts around the clicked one, innermost first.
	 */
	function readingCase(attrId: string, note: string, range: SectionRange, nesting: string[] = []) {
		const target = el({ tag: "p", text: "body" });
		let node = el({
			cls: "callout",
			attrs: { "data-callout": attrId },
			children: [target],
		});
		for (const outerId of nesting) {
			node = el({
				cls: "callout",
				attrs: { "data-callout": outerId },
				children: [node],
			});
		}
		const section = el({ cls: "el-div", children: [node] });
		const preview = el({ children: [section] });
		const container = el({ children: [preview] });
		const v = view({
			containerEl: container,
			editor: editor(note),
			previewEl: preview,
			sections: new Map([[section, range]]),
		});
		return { target, section, plugin: plugin(v) };
	}

	it("matches id and quote depth together", () => {
		const text = "a\nb\nc\n\n> [!note] Outer\n> > [!warning] Inner\n> > body";
		const c = readingCase("warning", text, { lineStart: 4, lineEnd: 6 }, ["note"]);
		const result = resolveContext(c.plugin, trigger(c.target));

		assert.ok(result);
		assert.strictEqual(result.role, "regular");
		if (result.role !== "regular") return;
		assert.strictEqual(result.id, "warning");
		assert.strictEqual(result.callout.headerLine, 5);
		assert.strictEqual(result.callout.quoteDepth, 2);
	});

	it("matches in Obsidian's attribute space, not in the id's own spelling", () => {
		// `> [!multi word]` renders as `data-callout="multi-word"`; comparing the
		// attribute against the space-form source id would never match.
		const text = "> [!multi word] Title\n> body";
		const c = readingCase("multi-word", text, { lineStart: 0, lineEnd: 1 });
		const result = resolveContext(c.plugin, trigger(c.target));

		// The caller still gets the space form back.
		assert.strictEqual(result?.id, "multi word");
	});

	it("reads the section's own lines out of the whole note", () => {
		// Obsidian's section `text` is the WHOLE note; matching all of it would
		// land on the same-type callout above this section.
		const text = "> [!warning] Earlier\n\n> [!warning] Mine\n> body";
		const c = readingCase("warning", text, { lineStart: 2, lineEnd: 3 });
		const result = resolveContext(c.plugin, trigger(c.target));
		assert.strictEqual(result?.role === "regular" && result.callout.headerLine, 2);
	});

	it("falls back to the same id at another depth", () => {
		const text = "> > [!warning] Nested only";
		const c = readingCase("warning", text, { lineStart: 0, lineEnd: 0 });
		const result = resolveContext(c.plugin, trigger(c.target));

		assert.strictEqual(result?.id, "warning");
		assert.strictEqual(result?.role === "regular" && result.callout.quoteDepth, 2);
	});

	it("falls back to another callout at the same depth", () => {
		const c = readingCase("warning", "> [!note] Something else", { lineStart: 0, lineEnd: 0 });
		assert.strictEqual(resolveContext(c.plugin, trigger(c.target))?.id, "note");
	});

	it("falls back to the first callout in the section as a last resort", () => {
		const c = readingCase("warning", "> > [!note] Deep\n> > body", { lineStart: 0, lineEnd: 1 });
		assert.strictEqual(resolveContext(c.plugin, trigger(c.target))?.id, "note");
	});

	it("resolves nothing when the section holds no callout header at all", () => {
		const c = readingCase("warning", "plain paragraph", { lineStart: 0, lineEnd: 0 });
		assert.strictEqual(resolveContext(c.plugin, trigger(c.target)), null);
	});

	it("refuses a rendered callout carrying no id", () => {
		const c = readingCase("", "> [!note] N", { lineStart: 0, lineEnd: 0 });
		assert.strictEqual(resolveContext(c.plugin, trigger(c.target)), null);
	});

	it("resolves nothing when the section cannot say where it is", () => {
		const c = readingCase("note", "> [!note] N", null);
		assert.strictEqual(resolveContext(c.plugin, trigger(c.target)), null);
	});

	it("refuses a callout rendered from another note — an embed", () => {
		const target = el({ tag: "p", text: "body" });
		const section = el({
			cls: "el-div",
			children: [el({ cls: "callout", attrs: { "data-callout": "note" }, children: [target] })],
		});
		const preview = el({ children: [section] });
		const v = view({
			containerEl: el({ children: [preview] }),
			editor: editor("> [!note] N"),
			previewEl: preview,
			sections: new Map([[section, { lineStart: 0, lineEnd: 0 }]]),
			sourcePath: "other.md",
		});
		assert.strictEqual(resolveContext(plugin(v), trigger(target)), null);
	});

	it("stops at the innermost section, never the note around an embed", () => {
		// The embed's section cannot say where it is; the host section around
		// it can, but its lines are the wrong note's.
		const c = readingCase("note", "> [!note] Host", { lineStart: 0, lineEnd: 0 });
		const embedded = el({ tag: "p", text: "embedded" });
		const embedSection = el({
			cls: "el-div",
			children: [el({ cls: "callout", attrs: { "data-callout": "note" }, children: [embedded] })],
		});
		c.target.appendChild(embedSection);
		rememberSections(editor("> [!note] Embedded"), new Map([[embedSection, null]]), "other.md");
		assert.strictEqual(resolveContext(c.plugin, trigger(embedded)), null);
	});

	describe("callouts of one type, side by side", () => {
		/** A section element with `structure` inside, and its clickable leaves. */
		function siblingsCase(note: string, build: (leaf: (text: string) => FakeElement) => FakeElement) {
			const leaves = new Map<string, FakeElement>();
			const leaf = (text: string) => {
				const p = el({ tag: "p", text });
				leaves.set(text, p);
				return p;
			};
			const section = el({ cls: "el-div", children: [build(leaf)] });
			const preview = el({ children: [section] });
			const lines = note.split("\n").length;
			const v = view({
				containerEl: el({ children: [preview] }),
				editor: editor(note),
				previewEl: preview,
				sections: new Map([[section, { lineStart: 0, lineEnd: lines - 1 }]]),
			});
			const headerFor = (text: string): number | null => {
				const result = resolveContext(plugin(v), trigger(leaves.get(text)!));
				return result?.role === "regular" ? result.callout.headerLine : null;
			};
			return { headerFor };
		}
		const callout = (id: string, ...children: FakeElement[]) =>
			el({ cls: "callout", attrs: { "data-callout": id }, children });

		it("tells two nested siblings apart by their order", () => {
			const note = "> [!note] Outer\n> > [!tip] A\n> > a\n>\n> > [!tip] B\n> > b";
			const c = siblingsCase(note, (leaf) =>
				callout("note", callout("tip", leaf("a")), callout("tip", leaf("b"))),
			);
			assert.strictEqual(c.headerFor("a"), 1);
			assert.strictEqual(c.headerFor("b"), 4);
		});

		it("still tells them apart inside a plain blockquote, where depths disagree", () => {
			// The rendered depth is 1, the source's 2: only the id rung matches,
			// and the order picks the line there too.
			const note = "> plain\n>\n> > [!tip] One\n> > one\n>\n> > [!tip] Two\n> > two";
			const c = siblingsCase(note, (leaf) =>
				el({ tag: "blockquote", children: [callout("tip", leaf("one")), callout("tip", leaf("two"))] }),
			);
			assert.strictEqual(c.headerFor("one"), 2);
			assert.strictEqual(c.headerFor("two"), 5);
		});
	});
});

/* -------------------------------------------------------------------------- */
/* 102 — resolution order                                                      */
/* -------------------------------------------------------------------------- */

describe("resolveContext — resolution order", () => {
	it("prefers the pill over the heading bar it sits inside", () => {
		// A pill in a heading title is inside `.cs-heading-callout`; without the
		// most-specific-first order every pill click would edit the heading.
		const pill = el({
			tag: "span",
			cls: "cs-inline-callout",
			attrs: { "data-callout": "tip" },
		});
		const bar = el({ tag: "h2", cls: "cs-heading-callout", children: [pill] });
		const preview = el({ children: [bar] });
		const container = el({ children: [preview] });
		const v = view({
			containerEl: container,
			editor: editor("## [!note] Title"),
			previewEl: preview,
			sections: new Map([[bar, { lineStart: 0, lineEnd: 0 }]]),
		});

		const result = resolveContext(plugin(v), trigger(pill));
		assert.strictEqual(result?.role, "inline");
		assert.strictEqual(result?.id, "tip");
	});

	it("prefers the heading bar over the block resolvers below it", () => {
		const token = el({ tag: "span", cls: "cs-heading-token" });
		const bar = el({ tag: "h2", cls: "cs-heading-callout", children: [token] });
		// …wrapped in a rendered block callout, which the third resolver matches.
		const block = el({
			cls: "callout",
			attrs: { "data-callout": "note" },
			children: [bar],
		});
		const preview = el({ children: [block] });
		const container = el({ children: [preview] });
		const v = view({
			containerEl: container,
			editor: editor("## [!tip] Title"),
			previewEl: preview,
			sections: new Map([
				[bar, { lineStart: 0, lineEnd: 0 }],
				[block, { lineStart: 0, lineEnd: 0 }],
			]),
		});

		const result = resolveContext(plugin(v), trigger(token));
		assert.strictEqual(result?.role, "heading");
		assert.strictEqual(result?.id, "tip");
	});

	it("falls through every resolver to null on an unrelated element", () => {
		const target = el({ tag: "p", text: "just prose" });
		const container = el({ children: [target] });
		const v = view({ containerEl: container, editor: editor("just prose") });

		assert.strictEqual(resolveContext(plugin(v), trigger(target)), null);
	});

	it("carries the clicked element through on every role", () => {
		// The menu items read `targetEl` back for their own DOM work.
		const label = el({ tag: "span", text: "Tip" });
		const pill = el({
			tag: "span",
			cls: "cs-inline-callout",
			attrs: { "data-callout": "tip" },
			children: [label],
		});
		const container = el({ children: [pill] });
		const v = view({ containerEl: container, editor: editor("") });

		const result = resolveContext(plugin(v), trigger(label)) as Context;
		assert.strictEqual(result.targetEl, asEl(label));
	});
});
