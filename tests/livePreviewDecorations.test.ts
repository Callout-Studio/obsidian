/**
 * tests/livePreviewDecorations.test.ts — which callouts Live Preview draws on a line
 * that also holds code, math or a comment.
 *
 * The syntax tree is a real CodeMirror one. Its language knows only what these tests
 * need, and gives it the names that Obsidian's own language does. How the callouts look
 * is in e2e/stories/calloutForms.e2e.ts.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { StreamLanguage } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { editorLivePreviewField } from "obsidian";
import type { App } from "obsidian";
import { buildDecorations } from "../src/editor/livepreview/calloutViewPlugin";
import { CalloutRegistry } from "../src/manager/CalloutRegistry";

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
	{ text: /^(?:\[\[.*?\]\]+|\]\(.*?\))/, name: "link" },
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

/** The pieces of `markdown` that Live Preview draws something else in place of, in order. */
function drawn(markdown: string): string[] {
	const registry = new CalloutRegistry();
	registry.load(null);
	const app = { vault: {}, workspace: { getLeavesOfType: () => [] } } as unknown as App;
	const state = EditorState.create({ doc: markdown, extensions: [obsidianNames, editorLivePreviewField] });
	const view = { state, visibleRanges: [{ from: 0, to: state.doc.length }] } as unknown as EditorView;

	const host = { app, registry, settings: registry.settings };
	const { decorations, raised } = buildDecorations(view, host, state.selection, false);
	const pieces: { from: number; text: string }[] = [];
	for (const set of [decorations, raised]) {
		set.between(0, state.doc.length, (from, to, { spec }) => {
			if ((spec as { widget?: unknown }).widget && to > from)
				pieces.push({ from, text: state.sliceDoc(from, to) });
		});
	}
	return pieces.sort((a, b) => a.from - b.from).map(({ text }) => text);
}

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
			"$$\nx\n$$ [!tip]": ["[!tip]"],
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

	it("takes no link for the start of a comment", () =>
		draws({
			"[[50%% off]] [!tip]": ["[!tip]"],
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
