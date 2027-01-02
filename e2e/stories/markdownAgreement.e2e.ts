/**
 * e2e/stories/markdownAgreement.e2e.ts — the plugin reads notes as text to find, count,
 * replace and convert callouts, and Obsidian has a reader of its own that decides what is
 * drawn. Here both read the same awkward Markdown, and must find the same callouts.
 *
 * There is no expected answer beside the texts: it is what Obsidian draws.
 */
import { browser } from "@wdio/globals";
import assert from "node:assert/strict";
import { scanCalloutOccurrences } from "../../src/usage/scanCalloutOccurrences";
import { closeWelcome } from "../support/firstLaunch";
import { type NoteMode, openNote } from "../support/notes";
import { settled, story } from "../support/story";

const TEXTS = {
	"code spans": [
		"a `[!tip]` b",
		"a ``[!tip] ` `` b [!note]",
		"a `[!tip] b [!note]",
		"a `x\n[!tip]` b",
		"`a` [!tip] `b`",
		"a `[!tip]`` b ` c",
	],
	"code blocks": [
		"```\n[!tip]\n```\n[!note]",
		"```js\n> [!tip]\n```",
		"~~~\n[!tip]\n```\n[!note]\n~~~\n[!bug]",
		"````\n```\n[!tip]\n```\n[!note]\n````\n[!bug]",
		"```\n[!tip] never closed",
		"    [!tip] by its indent\n\n[!note]",
		"text\n    [!tip] not code, a line goes on",
		"- item\n\n      [!tip] code in a list\n\n- [!note]",
		"- item\n\n    [!tip] a paragraph in a list",
		"> ```\n> [!tip]\n> ```\n> [!note]",
		"> ```\n> [!tip]\n\n[!note] the quote ended, and the code with it",
		"\t[!tip] by a tab",
		"``` [!tip] ```\n[!note]",
		"   ```\n[!tip]\n   ```",
	],
	"math and comments": [
		"a $[!tip]$ b",
		"$$\n[!tip]\n$$\n[!note]",
		"costs $5 and [!tip] and $6",
		"a %%[!tip]%% b [!note]",
		"%%\n[!tip]\n%%\n[!note]",
		"%% [!tip]\n\n[!note] %%\n\n[!bug]",
		"<!-- [!tip] --> [!note]",
		"<!--\n\n[!tip]\n\n-->\n\n[!note]",
		"<!--\n[!tip]\n--> [!note]",
		"a <!-- [!tip] --> [!note]",
		"a <!-- never closed [!tip]\n\n[!note]",
		"<!-- never closed [!tip]\n\n[!note]",
	],
	html: [
		"<div>[!tip]</div>",
		"<div>\n[!tip]\n</div>\n\n[!note]",
		"a <b>[!tip]</b> c",
		'a <span title="[!tip]">x</span> [!note]',
		"<pre>\n[!tip]\n\n[!note]\n</pre>\n\n[!bug]",
	],
	"links and images": [
		"[[Note|[!tip]]]",
		"[[Note#[!tip]]] [!note]",
		"![[Note|[!tip]]]",
		"[!tip](https://example.com)",
		"<https://example.com/[!tip]> [!note]",
		"[^1] [!tip]\n\n[^1]: a [!note]",
		"text ^[a [!tip] note]",
	],
	frontmatter: ["---\na: '[!tip]'\n---\n[!note]", "a\n\n---\n\n[!tip]\n\n---\n"],
	"block callouts": [
		"> [!tip] T\n> [!note]",
		">[!tip]\n>text",
		">  [!tip] two spaces",
		">\t[!tip] a tab",
		"> \t[!tip] a space and a tab",
		">  > [!tip] spaces between",
		">>[!tip] none",
		"> - a\n> - > [!tip] in a list in a quote",
		"> a\n> - > [!tip] T\n> - > [!note] T",
		"> [!tip] T\nlazy [!note]",
		"> [!tip] T\n>\n> > [!note] T\n> > [!bug]",
		"> [!tip] T\n> - [!note]",
		"> a\n\n> [!tip] a new quote",
		"> text\n> [!tip] not first",
		"> text\n>\n> [!tip] after an empty line",
		"> [!tip]\n\n> [!note]",
		"> [!tip]\n>> [!note]\n>>> [!bug]",
		"> > [!tip] in a quote",
		"- > [!tip] in a list\n  > text",
		"1. a\n   > [!tip] T\n   > [!note]",
		"> - [!tip] in a list in a quote",
		"> [! tip ] spaces",
		"> [!tip|wide pink]- T",
		"> [!] empty",
		"> [!tip]no space",
		"> [!TIP] in capitals",
		"> [!my own type] T",
		"   > [!tip] three spaces",
		"text\n> [!tip] right after a line",
		"> [!tip]\\\n> x",
		"> **[!tip]** bold",
		"> [!tip] a `[!note]` b",
	],
	headings: [
		"# [!tip]",
		"####### [!tip] seven",
		"#[!tip] no space",
		"  ## [!tip] indented",
		"## [!tip] T ##",
		"- ## [!tip] in a list",
		"## [!tip] A\n## [!note] B",
		"## `[!tip]`",
		"## [!tip]{pill} heading",
	],
	"inline callouts": [
		"[!tip]{a {b} c}",
		"[!tip]{`}` code}",
		"[!tip]{a \\} b}",
		"[!tip] {apart}",
		"[!tip]{}",
		"\\[!tip]",
		"![!tip]",
		"[!tip]-[!note]",
		"[[!tip]]",
		"[ [!tip] ]",
		"- [ ] [!tip] a task",
		"- [x] [!tip]",
		"| a | b |\n| - | - |\n| [!tip] | [!note\\|pink] |",
		"**[!tip]** _[!note]_ ==[!bug]== ~~[!info]~~",
		"tag #a[!tip]",
		"[!tip\n]",
		"[!a [!tip] b]",
		"x[!tip]y",
		"[!עברית] and [!日本語]",
		"[!tip]^block-id\n\n[!note] ^id",
	],
	"side by side": [
		"[!tip][!note]",
		"[!tip][!note][!bug]",
		"[!tip][!note][!bug][!info]",
		"[!tip][!note] [!bug][!info]",
		"[!tip][!note]{x}[!bug]",
		"[!tip]{x}[!note]",
		"[!tip|pink][!note|blue]",
		"- [!tip][!note]",
		"- [ ] [!tip][!note]",
		"**[!tip][!note]**",
		"`a` [!tip][!note]",
		"[text][!note]",
		"[text][!note][!tip]",
	],
	// Code, math and comments hide what is inside them, and nothing else on their line.
	"beside code, math and comments": [
		// At the start of the line.
		"`code` text [!tip]{x}",
		"`code`[!tip]",
		"`a` [!tip] `b` [!note]",
		"`[!tip]` text [!note]",
		"`a` **[!tip]** [!note]",
		"**`a`** [!tip]",
		"==`a`== [!tip]",
		"``a ` b`` [!tip]",
		"```a``` [!tip]",
		"`a\\` [!tip]",
		"`%%` [!tip] `%%`",
		"`$` [!tip] `$`",
		"$x$ [!tip]",
		"$$x$$ [!tip]",
		"$[!tip]$ $x$ [!note]",
		"%%a%% [!tip]",
		"%%a%%[!tip]",
		"%% a %% %% b %% [!tip]",
		"<!-- a --> [!tip]",
		"#math [!tip]",
		"#comments [!tip]",
		"text\n`a` [!tip]\n$x$ [!note]\n%%a%% [!bug]",
		// Where one that began on a line above ends.
		"%%\na\n%% [!tip]",
		"%%\na [!note] %% b [!tip]",
		"%%\na\n\n[!note] %% [!tip]{x}",
		"%%\na\n%% [!tip] %%b%% [!note]",
		"text %%a\nb%% [!tip]",
		"- item\n  %%\n  a\n  %% [!tip]",
		"> text\n> %%\n> a\n> %% [!tip]",
		// These are text, and hide nothing.
		"a \\`[!tip]\\` b",
		"\\`a\\` [!tip]{b} [!note]",
		"\\$a$ [!tip]",
		// In other Markdown.
		"- `a` [!tip]",
		"1. `a` [!tip]",
		"- [ ] `a` [!tip]",
		"> `a` [!tip]",
		"> ``a`` [!tip]",
		"> ``[!tip]`` [!note]",
		"> [!note] T\n> `a` [!tip]",
		"> [!note] T\n> %%a%% [!tip]",
		"| `a` [!tip] | b |\n| - | - |\n| $x$ [!note] | %%c%% [!bug] |",
		"## `a` [!tip]",
		"## $x$ [!tip]",
		"## %%a%% [!tip]",
		"[^1]: `a` [!tip]\n\nx[^1]",
		// Its own text goes on past a brace in them, and it can be no callout after them too.
		"`{` [!tip]{a `}` b} c}",
		"[!tip]{a $}$ b}",
		"[!tip]{a %%}%% b} [!note]",
		"`a` \\[!tip] [!note]",
		"`a` [!tip](https://example.com) [!note]",
		"`a` [[Note#[!tip] T]] [!note]",
		"$5 [!tip] $6",
		"[a](https://example.com/?q=%%) [!tip]",
		"```\n`a` [!tip]\n```\n`a` [!note]",
		"```js\nlist[!tip]\n```\n[!note]",
		"```yaml\na: [!tip]\n```\n[!note]",
		"> ```js\n> list[!tip]\n> ```\n> `a` [!note]",
		"---\na: [!tip]\n---\n`a` [!note]",
	],
};

/** What Live Preview reads in the same way. In the other texts, Obsidian's editor itself differs from Reading view. */
const ALSO_WHILE_WRITING = ["beside code, math and comments", "frontmatter", "headings", "side by side"] as const;

/**
 * Here only Live Preview draws a callout, and the plugin goes by that: Reading view has
 * the words of a link or an image, or a heading that is written in another way.
 */
const ONLY_WHILE_WRITING = [
	"[a [!tip] b](https://example.com)",
	"[!tip][ref]\n\n[ref]: https://example.com",
	"![alt [!tip]](x.png)",
	"[!tip] under\n===",
	"[!tip] under\n---",
];

/** The callouts drawn in the open note. */
const readDrawnCallouts = (): Promise<string[]> =>
	browser.execute(() =>
		Array.from(
			document.querySelectorAll(
				".workspace-leaf.mod-active :is(.callout, .cs-heading-callout, .cs-inline-callout)",
			),
		)
			.filter((callout) => callout.getClientRects().length > 0)
			.map((callout) => {
				const form = callout.matches(".callout")
					? "block"
					: callout.matches(".cs-heading-callout")
						? "heading"
						: "inline";
				return `${form} ${callout.getAttribute("data-callout")}`;
			})
			.sort(),
	);

const ROLES = { regular: "block", heading: "heading", inline: "inline" };

/** What the plugin finds in the same text. */
const readFound = (markdown: string): string[] =>
	scanCalloutOccurrences("Note.md", markdown)
		.map(({ role, identity }) => `${ROLES[role]} ${identity}`)
		.sort();

/** A callout before and after each text, so that the note is known to be drawn, also after code that never ends. */
const START = "> [!start]\n\n";
const END = "\n\n> [!end]\n";

/** Read all of `texts` both ways, and give those that come out different. */
async function readDifferences(texts: string[], mode: NoteMode): Promise<Record<string, object>> {
	const different: Record<string, object> = {};
	for (const markdown of texts) {
		// Properties are only at the very top.
		const note = (markdown.startsWith("---") ? "" : START) + markdown + END;
		await openNote("Agreement.md", note, mode);
		// On a computer the cursor is in the callout at the top, which is then not drawn.
		const compared = (callouts: string[]): string =>
			callouts.filter((callout) => mode === "reading" || callout !== "block start").join();
		const drawn = compared(await settled(readDrawnCallouts));
		const found = compared(readFound(note));
		if (drawn !== found) different[markdown] = { drawn, found };
	}
	return different;
}

story("The plugin and Obsidian read the same Markdown", () => {
	before(closeWelcome);
	for (const [about, texts] of Object.entries(TEXTS)) {
		it(`finds what is drawn: ${about}`, async () => {
			assert.deepEqual(await readDifferences(texts, "reading"), {});
		});
	}
	for (const about of ALSO_WHILE_WRITING) {
		it(`finds what is drawn while writing: ${about}`, async () => {
			assert.deepEqual(await readDifferences(TEXTS[about], "live preview"), {});
		});
	}
	it("finds what only Live Preview draws", async () => {
		assert.deepEqual(await readDifferences(ONLY_WHILE_WRITING, "live preview"), {});
	});
});
