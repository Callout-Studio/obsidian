/**
 * tests/livePreviewDecorations.test.ts — which callouts Live Preview draws on a line
 * that also holds code, math, a comment, or another callout right beside it.
 *
 * The syntax tree is a real CodeMirror one. Its language knows only what these tests
 * need, and gives it the names that Obsidian's own language does. How the callouts look
 * is in e2e/stories/calloutForms.e2e.ts.
 */
import "./support/fakeDom";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { StreamLanguage, syntaxTree } from "@codemirror/language";
import { EditorState, RangeSet, type Range } from "@codemirror/state";
import { Decoration, type DecorationSet, type EditorView, type WidgetType } from "@codemirror/view";
import { editorLivePreviewField } from "obsidian";
import type { App } from "obsidian";
import { buildDecorations } from "../src/editor/livepreview/calloutViewPlugin";
import { CalloutRegistry } from "../src/manager/CalloutRegistry";
import type { FakeElement } from "./support/fakeDom";

/**
 * What Obsidian's editor calls the text between two marks, which can be lines apart.
 * CodeMirror makes a node only for a name with a tag it knows, so each gets one.
 */
const BLOCKS = [
	{ mark: /^```/, name: "hmd-codeblock", startsLine: true },
	{ mark: /^---/, name: "hmd-frontmatter", startsLine: true },
	{ mark: /^\$\$/, name: "math", startsLine: false },
	{ mark: /^%%/, name: "comment", startsLine: false },
];

/** What is over at the end of its line at the latest. A tag has its own text in its name. */
const SPANS = [
	{ text: /^`(?!`)[^`]*(?:`|$)/, name: "inline-code monospace" },
	{ text: /^\$[^$\s][^$]*\$(?!\d)/, name: "math atom" },
	{ text: /^#math\b/, name: "hashtag meta tag-math" },
	{ text: /^\]\(.*?\)/, name: "link" },
	// The label of a reference link, with the bracket before it.
	{ text: /^\]\[[^\]]+\]/, name: "formatting-link-string string url" },
	// In a quote, the editor does not know code in two backticks.
	{ text: /^``+/, name: "quote" },
];

const obsidianNames = StreamLanguage.define<{ block: (typeof BLOCKS)[number] | undefined }>({
	startState: () => ({ block: undefined }),
	token(stream, state) {
		const { block } = state;
		if (block) {
			if (stream.match(block.mark)) {
				state.block = undefined;
				return `${block.name} meta`;
			}
			// In a language, code is many nodes: in `list[!tip]` each word and each sign is one.
			if (stream.match(/^\w+/)) return `${block.name} variableName`;
			return stream.next() === "!" ? `${block.name} operator` : `${block.name} punctuation`;
		}
		const atStart = stream.sol();
		state.block = BLOCKS.find(({ mark, startsLine }) => (atStart || !startsLine) && stream.match(mark));
		if (state.block) return `${state.block.name} meta`;
		const span = SPANS.find(({ text }) => stream.match(text));
		if (!span) stream.next();
		return span?.name ?? null;
	},
});

/** Obsidian hides the label of `[text][label]` itself, in one piece with the bracket before it. */
function hiddenByObsidian(state: EditorState): DecorationSet {
	const hidden: Range<Decoration>[] = [];
	syntaxTree(state).iterate({
		enter: ({ name, from, to }) => {
			if (name.includes("link-string")) hidden.push(Decoration.replace({}).range(from, to));
		},
	});
	return Decoration.set(hidden);
}

/** A widget that is drawn: the Markdown it stands for, and where it stands. */
interface Drawn {
	source: string;
	at: number;
	widget: WidgetType;
}

/** The widgets that CodeMirror draws in `markdown`, in order. */
function drawWidgets(markdown: string): Drawn[] {
	const registry = new CalloutRegistry();
	registry.load(null);
	const app = { vault: {}, workspace: { getLeavesOfType: () => [] } } as unknown as App;
	const state = EditorState.create({ doc: markdown, extensions: [obsidianNames, editorLivePreviewField] });
	const view = { state, visibleRanges: [{ from: 0, to: state.doc.length }] } as unknown as EditorView;

	const host = { app, registry, settings: registry.settings };
	const { decorations, raised } = buildDecorations(view, host, state.selection, false);
	const widgets: Drawn[] = [];
	RangeSet.spans([raised, decorations, hiddenByObsidian(state)], 0, state.doc.length, {
		span: () => {},
		point: (from, to, { spec }) => {
			const { widget } = spec as { widget?: WidgetType & { sourceLen?: number } };
			// A widget that replaces nothing stands right after its source.
			const source = state.sliceDoc(from === to ? from - (widget?.sourceLen ?? 0) : from, to);
			if (widget && source) widgets.push({ source, at: from, widget });
		},
	});
	return widgets;
}

const drawn = (markdown: string): string[] => drawWidgets(markdown).map(({ source }) => source);

function draws(expected: Record<string, string[]>): void {
	for (const [markdown, callouts] of Object.entries(expected)) {
		assert.deepEqual(drawn(markdown), callouts, markdown);
	}
}

describe("Live Preview beside code, math and comments", () => {
	it("draws a callout on a line that starts with one of them", () =>
		draws({
			"`UmbracoHelper` normal text [!tip]{Additional information}": ["[!tip]{Additional information}"],
			"`code`[!tip]": ["[!tip]"],
			"`one` [!tip] `two` [!note]": ["[!tip]", "[!note]"],
			"$x$ text [!tip]": ["[!tip]"],
			"$$x$$ text [!tip]": ["[!tip]"],
			"%%hidden%% text [!tip]": ["[!tip]"],
			"`code` $x$ %%hidden%% [!tip]": ["[!tip]"],
			"#math text [!tip]": ["[!tip]"],
			"`code` [[Plan#[!tip] Title]]": ["[!tip] "],
			"%%hidden%% [[#[!tip]]]": ["[[#[!tip]]]"],
		}));

	it("draws a callout on the line where one of them ends", () =>
		draws({
			"%%\nhidden\n%% [!tip]": ["[!tip]"],
			"%%\nhidden [!note] %% text [!tip]{x}": ["[!tip]{x}"],
			"%%\nhidden\n\nhidden %% [[#[!tip]]]": ["[[#[!tip]]]"],
			"text %%hidden\nhidden%% [!tip] %%hidden%% [!note]": ["[!tip]", "[!note]"],
			"%%\na %% [!tip] %% b\n[!note] %% [!bug]": ["[!tip]", "[!bug]"],
		}));

	it("draws a callout with one of them anywhere else on the line", () =>
		draws({
			" `code` [!tip]": ["[!tip]"],
			"text `code` [!tip]": ["[!tip]"],
			"[!tip] `code`": ["[!tip]"],
			"[!tip]`code`[!note]": ["[!tip]", "[!note]"],
			"- `code` [!tip]": ["[!tip]"],
			"> `code` [!tip]": ["[!tip]"],
			"| `code` [!tip] |": ["[!tip]"],
			"## `code` [!tip]": ["[!tip]"],
			"## %%hidden%% [!tip]": ["[!tip]"],
			"costs $5 [!tip] and $6": ["[!tip]"],
		}));

	it("takes no address of a link for the start of a comment", () =>
		draws({
			"[a](https://example.com/?q=%%) [!tip]": ["[!tip]"],
		}));

	it("finds the end of a callout's text past the braces in them", () =>
		draws({
			"[!tip]{with `code`}": ["[!tip]{with `code`}"],
			"`{` [!tip]{a `}` b} c}": ["[!tip]{a `}` b}"],
			"[!tip]{a $}$ b} c}": ["[!tip]{a $}$ b}"],
			"[!tip]{a %%}%% b} c}": ["[!tip]{a %%}%% b}"],
			"[!tip]{$5} and $6}": ["[!tip]{$5}"],
		}));

	it("leaves what is inside them as it is", () =>
		draws({
			"`[!tip]` text [!note]": ["[!note]"],
			"`[!tip] never closed": [],
			"> ``[!tip]`` text [!note]": ["[!note]"],
			"`[[Plan#[!tip] Title]]` text": [],
			"> ``[[#[!tip]]]`` text": [],
			"$[!tip]$ text [!note]": ["[!note]"],
			"%%[!tip]%% text [!note]": ["[!note]"],
			"%%\n> [!tip] Title\n## [!tip] Title\n[[#[!tip]]]": [],
			"[!t%%hidden%%ip]": [],
			"$$\n[!tip]\n$$": [],
			"---\na: [!tip]\n---\n[!note]": ["[!note]"],
		}));

	it("leaves a code block as it is, in any language", () =>
		draws({
			"```js\nlist[!tip]\n```\n[!note]": ["[!note]"],
			"```md\n`code` [!tip]{text}\n## [!tip] Title\n[[Plan#[!tip] Title]]\n```\n[!note]": ["[!note]"],
		}));
});

/** Obsidian reads `[!tip][!note]` as the text of a link and its label, and hides the label. */
describe("Live Preview with callouts side by side", () => {
	it("draws each of them", () =>
		draws({
			"[!tip][!note]": ["[!tip]", "[!note]"],
			"[!tip][!note][!bug]": ["[!tip]", "[!note]", "[!bug]"],
			"[!tip][!note][!bug][!info]": ["[!tip]", "[!note]", "[!bug]", "[!info]"],
			"[!tip][!tip] [!tip][!tip]": ["[!tip]", "[!tip]", "[!tip]", "[!tip]"],
			"text [!tip][!note] text": ["[!tip]", "[!note]"],
		}));

	it("draws them with a text or a color", () =>
		draws({
			"[!tip][!note]{text}": ["[!tip]", "[!note]{text}"],
			"[!tip]{text}[!note]": ["[!tip]{text}", "[!note]"],
			"[!tip]{one}[!note]{two}": ["[!tip]{one}", "[!note]{two}"],
			"[!tip|pink][!note|blue]": ["[!tip|pink]", "[!note|blue]"],
			"[!tip][!note|blue]{text}[!bug]": ["[!tip]", "[!note|blue]{text}", "[!bug]"],
		}));

	it("draws them in other Markdown", () =>
		draws({
			"- [!tip][!note]": ["[!tip]", "[!note]"],
			"> [!tip][!note]": ["[!tip]", "[!note]"],
			"| [!tip][!note] |": ["[!tip]", "[!note]"],
			"## [!tip][!note]": ["[!tip]", "[!note]"],
			"## Title [!tip][!note]": ["[!tip]", "[!note]"],
			"`code` [!tip][!note]": ["[!tip]", "[!note]"],
		}));

	it("draws a callout right after other text in brackets", () =>
		draws({
			"[text][!note]": ["[!note]"],
			"[text][!note][!tip]": ["[!note]", "[!tip]"],
			"[text][!note]{text}": ["[!note]{text}"],
		}));

	it("leaves a link with a label as it is", () =>
		draws({
			"[text][label]": [],
			"[!tip][label]": ["[!tip]"],
			"[text][label][!tip]": ["[!tip]"],
			"`[!tip][!note]`": [],
		}));
});

describe("A click on a callout in Live Preview", () => {
	/** `markdown`, with the caret where a click on its callout number `index` puts it. */
	function click(markdown: string, index: number): string {
		const { widget, at } = drawWidgets(markdown)[index]!;
		let caret = -1;
		const view = {
			state: EditorState.create({ doc: markdown }),
			posAtDOM: () => at,
			posAtCoords: () => null,
			focus: () => {},
			dispatch: ({ selection }: { selection: { head: number } }) => {
				caret = selection.head;
			},
		} as unknown as EditorView;
		const pill = widget.toDOM(view) as unknown as FakeElement;
		pill.fire("mousedown", { button: 0, preventDefault: () => {} });
		return `${markdown.slice(0, caret)}‸${markdown.slice(caret)}`;
	}

	it("puts the caret in that callout, with others right beside it", () => {
		const pills = "[!tip][!tip][!tip][!tip]";
		assert.equal(click(pills, 0), "[!‸tip][!tip][!tip][!tip]");
		assert.equal(click(pills, 1), "[!tip][!‸tip][!tip][!tip]");
		assert.equal(click(pills, 2), "[!tip][!tip][!‸tip][!tip]");
		assert.equal(click(pills, 3), "[!tip][!tip][!tip][!‸tip]");
	});
});
