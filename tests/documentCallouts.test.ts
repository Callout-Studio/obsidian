import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	forEachCalloutToken,
	iterateDocumentCalloutLines,
	iterateDocumentCallouts,
} from "../src/editor/documentCallouts";
import { scanLineForCalloutTokens } from "../src/editor/calloutTokens";
import { isCalloutTokenInCode } from "../src/editor/calloutCodeContext";
import { calloutIdentity } from "../src/utils/calloutId";
import { scanStringForUnknownCallouts } from "../src/utils/vaultCalloutScanner";

const ids = (source: string) => Array.from(iterateDocumentCallouts(source), ({ token }) => token.rawId);
const roles = (source: string) => Array.from(iterateDocumentCallouts(source), ({ token }) => [token.rawId, token.role]);

const exclusions: Array<[string, string, string[]]> = [
	["backtick fence", "```md\n[!fake]\n```\n[!real]", ["real"]],
	["tilde fence", "~~~\n[!fake]\n~~~\n[!real]", ["real"]],
	["unclosed fence", "[!real]\n```\n[!fake]", ["real"]],
	["short closer", "````\n```\n[!fake]\n````\n[!real]", ["real"]],
	["wrong closer", "```\n~~~\n[!fake]\n```\n[!real]", ["real"]],
	["trailing closer text", "```\n``` not a closer\n[!fake]\n```\n[!real]", ["real"]],
	["backticks in info invalidate an opener", "```bad`info [!real]", ["real"]],
	["quoted fence", "> ```\n> [!fake]\n> ```\n[!real]", ["real"]],
	["quote container ends an unclosed fence", "> ```\n> [!fake]\n[!real]", ["real"]],
	["list fence", "- ```\n  [!fake]\n  ```\n[!real]", ["real"]],
	["a sibling list item ends an unclosed list fence", "- ```\n  [!fake]\n- [!real]", ["real"]],
	["list-looking text inside a list fence remains code", "- ```\n  - [!fake]\n  ```\n[!real]", ["real"]],
	["indented code", "    [!fake]\n\t[!also-fake]\n[!real]", ["real"]],
	["indented code after a blank", "paragraph\n\n    [!fake]\n[!real]", ["real"]],
	["code indentation cannot interrupt a paragraph", "paragraph\n    [!real]", ["real"]],
	["leading inline callout is still a paragraph", "[!first]{body}\n    [!second]", ["first", "second"]],
	["list content is not indented code", "- item\n    [!real]", ["real"]],
	["list nested code", "- item\n\n      [!fake]\n\n  [!real]", ["real"]],
	["code in a quote", ">     [!fake]\n> [!real]", ["real"]],
	["inline code", "`[!fake]` [!real]", ["real"]],
	["double backticks", "`` `[!fake]` `` [!real]", ["real"]],
	["triple code span", "x ``` ``[!fake]` ``` [!real]", ["real"]],
	["unequal unmatched runs remain literal", "`[!real]``", ["real"]],
	["multiline single code span", "text `code\n[!fake]\ncode` [!real]", ["real"]],
	["multiline double code span", "text ``code\n[!fake] ` x\ncode`` [!real]", ["real"]],
	["blank lines stop code spans", "text `[!first]\n\n[!second]`", ["first", "second"]],
	["headings stop code spans", "text `[!first]\n# [!second]`", ["first", "second"]],
	[
		"quote starts a new block after an unmatched code delimiter",
		"text `[!first]\n> [!second]\n`",
		["first", "second"],
	],
	["code spans do not leave their quote", "> text `[!first]\n[!second]`", ["first", "second"]],
	["multiline code spans within one quote", "> text `code\n> [!fake]\n> end` [!real]", ["real"]],
	["heading code cannot continue into another paragraph", "# text `[!first]\n[!second]`", ["first", "second"]],
	["escaping one tick leaves the following tick active", "\\``[!fake]` [!real]", ["real"]],
	["same-line comment", "[!first] %% [!fake] %% [!second]", ["first", "second"]],
	["several comments", "%%[!fake]%%[!first]%%[!fake]%%[!second]", ["first", "second"]],
	["multiline comment", "[!first] %%\n[!fake]\n%% [!second]", ["first", "second"]],
	["unclosed comment", "[!first] %% [!fake]\n[!also-fake]", ["first"]],
	["empty comment", "%%%%[!real]", ["real"]],
	["comment delimiter inside code", "`%% [!fake]` [!real]", ["real"]],
	[
		"comment delimiter in a link's address",
		"[a](https://example.com/?q=%%) [!real]\n\n[!also-real]",
		["real", "also-real"],
	],
	["comment delimiter in an image's address", "![a](a%%b.png)[!real]", ["real"]],
	["comment delimiter in brackets that are no address", "[a](50%% off) [!fake]", []],
	["comment inside multiline code", "text ``%%\n[!fake]\n%%`` [!real]", ["real"]],
	["comment inside fence", "```\n%% [!fake]\n```\n[!real]", ["real"]],
	["comment inside indented code", "    %% [!fake]\n[!real]", ["real"]],
	["fence inside comment", "%%\n```\n[!fake]\n%%\n[!real]", ["real"]],
	["inline code inside comment", "%% `[!fake]\n%% [!real]", ["real"]],
	["comment ignores quotes and blank lines", "%%\n> ```\n\n# [!fake]\n%%\n[!real]", ["real"]],
	["frontmatter", "---\ntags: [!fake]\n---\n[!real]", ["real"]],
	["frontmatter terminator", "---\ntags: [!fake]\n...\n[!real]", ["real"]],
	["frontmatter BOM", "\uFEFF---\n[!fake]\n---\n[!real]", ["real"]],
	["later horizontal rule is not frontmatter", "text\n---\n[!real]", ["real"]],
	["mask cannot fabricate token bodies", "[!not%%hidden%%real] [!not`code`real] [!real]", ["real"]],
	["escapes respect odd/even backslash runs", "\\[!fake] \\\\[!real] \\\\\\[!fake]", ["real"]],
	["escaped code delimiter", "\\`[!real]", ["real"]],
	["wikilinks and links", "[[note#[!fake]]] [!fake](url) [!real]", ["real"]],
	["open wikilink", "[!real] [[note [!fake]", ["real"]],
	[
		"unknown and registered spelling have identical syntax",
		"[!note][!new-unregistered-type]",
		["note", "new-unregistered-type"],
	],
];

/** What is in a list and what is code beside it, as Obsidian's Reading view draws these notes. */
const lists: typeof exclusions = [
	// A blank line does not end a list, and an item may go back to an outer one.
	["loose nested items with tabs", "- a\n\n\t- b [!one]\n\n\t- c [!two]\n\n\t- d [!three]", ["one", "two", "three"]],
	["loose nested items with four spaces", "- a\n\n    - b [!one]\n\n    - c [!two]", ["one", "two"]],
	["loose nested items with numbers", "1. a\n\n    1. b [!one]\n\n    2. c [!two]", ["one", "two"]],
	["loose nested items with numbers and tabs", "10. a\n\n\t1. b [!one]\n\n\t2. c [!two]", ["one", "two"]],
	["loose nested tasks", "- [ ] a\n\n\t- [ ] b [!one]\n\n\t- [x] c [!two]", ["one", "two"]],
	["one blank line, before the second nested item", "- a\n\t- b [!one]\n\n\t- c [!two]", ["one", "two"]],
	["several blank lines, some with spaces in them", "- a\n\n \n\t- b [!one]\n\t\n\n\t- c [!two]", ["one", "two"]],
	[
		"loose items on three levels",
		"- a\n\t- b\n\t\t- c\n\n\t- d [!one]\n\n\t\t- e [!two]\n\n\t\t- f [!three]\n\n- g [!four]",
		["one", "two", "three", "four"],
	],
	["text of an outer item after a nested one", "- a\n\n\t- b\n\n    [!one]\n\n\t- c [!two]", ["one", "two"]],
	["callout blocks between nested items", "- a\n\n\t> [!one]\n\n\t- b\n\n\t> [!two]", ["one", "two"]],
	["loose nested items in a quote", "> - a\n>\n>     - b [!one]\n>\n>     - c [!two]", ["one", "two"]],
	["loose nested items in a quote, with tabs", "> - a\n>\n> \t- b [!one]\n>\n> \t- c [!two]", ["one", "two"]],
	[
		"loose nested items in a callout",
		"> [!note]\n> 1. a\n>\n>     1. b [!one]\n>\n>     2. c [!two]",
		["note", "one", "two"],
	],
	[
		"loose nested items in a callout in a list",
		"- a\n\n\t> [!note]\n\t> - b\n\t>\n\t>     - c [!one]\n\t>\n\t>     - d [!two]\n\n\t- e [!three]",
		["note", "one", "two", "three"],
	],
	["a list goes on after a line that is not indented", "- a\nb\n\n\t- c [!one]\n\n\t- d [!two]", ["one", "two"]],
	[
		"the next item of a list may stand further to the right",
		"- a\n\n     - b\n\n      - c [!one]\n\n\n   1. d\n\n    2. e [!two]",
		["one", "two"],
	],

	// Code is still code, in every item.
	["code in a nested item", "- a\n\n\t- b\n\n\t\t\t[!fake]\n\n\t- c [!real]", ["real"]],
	["code in an outer item after a nested one", "- a\n\n  - b\n\n  c\n\n      [!fake]\n\n  - d [!real]", ["real"]],
	["code in an item in a quote", "> - a\n>\n>       [!fake]\n>\n>     - b [!real]", ["real"]],
	["code after the end of a list", "- a\n\n\t- b\n\nc\n\n    [!fake]\n\n\t- [!fake]\n\n[!real]", ["real"]],
	["another kind of mark further to the right", "- a\n\n     - b\n\n      * [!fake]\n\n[!real]", ["real"]],
	["code after a heading that ends a list", "- a\n## b\n\n    [!fake]\n\n[!real]", ["real"]],
	["code after a line of stars", "- a\n\n* * *\n\n    [!fake]\n\n- - -\n\n    [!fake]\n\n[!real]", ["real"]],
	["code after a quote with a list in it", "> - a\n\n    [!fake]\n\n    - [!fake]\n\n[!real]", ["real"]],
	["a fence with a blank line in a list", "- ```\n  a\n\n  [!fake]\n  ```\n- [!real]", ["real"]],
	[
		"fences with blank lines in nested items",
		"- a\n\n\t- b\n\n\t  ```\n\t  c\n\n\t  [!fake]\n\t  ```\n\n\t```\n\n\t- [!fake]\n\t```\n\n\t- d [!real]",
		["real"],
	],
	["a fence in a list in a quote", "> - ```\n>   a\n>\n>   [!fake]\n>   ```\n> - [!real]", ["real"]],
	["an unclosed fence ends with its nested item", "- a\n\n\t- ```\n\n\t  [!fake]\n\n\t- [!real]", ["real"]],
	["a fence with a list in a quote in it", "- ```\n  > - [!fake]\n  [!fake]\n  ```\n- [!real]", ["real"]],
	["a fence with a list in it and an indented end", "```yaml\n- a\n  ```\n\n[!real]", ["real"]],
	["text under a bullet with nothing beside it", "-\n  a\n\n      [!fake]\n\n\t- [!real]", ["real"]],

	// Right after a `>`, a tab is worth four columns, wherever the quote stands.
	["a tab in a quote", "> \t[!fake]\n\n>\t[!fake]\n\n> [!real]", ["real"]],
	["a tab in a callout", "> [!note]\n> \t[!fake]\n>\n> a\n>\n>\t[!fake]\n> [!real]", ["note", "real"]],
	["a bullet and a quote after a tab in a quote", "> \t- [!fake]\n> \t> [!fake]\n\n> [!real]", ["real"]],
	["a tab in a quote in a list", "- a\n\n\t> \t[!fake]\n\n\t> [!real]", ["real"]],
	["a tab in a quote in a quote", "> >\t[!fake]\n\n> > [!real]", ["real"]],
	["a tab in a quote after the end of a list", "> - a\n>\n> b\n>\n> \t- [!fake]\n>\n> [!real]", ["real"]],
	["two tabs in a list in a quote", "> 1. a\n>\n> \t[!one]\n>\n> \t\t[!fake]\n>\n> \t- [!two]", ["one", "two"]],
	["a tab inside a paragraph in a quote", "> a\n> \t[!one]\n> \t- [!two]", ["one", "two"]],
	[
		"a callout in a list in a callout, with tabs",
		"> [!note]\n> - a\n> \t> [!one]\n> \t> b [!two]\n>\n> \t> [!three]",
		["note", "one", "two", "three"],
	],

	// Outside of a list, only four spaces or a tab come before code.
	[
		"a space before a tab",
		" \t[!one]\n\n>  \t[!two]\n\n>   \t- [!three]\n\n \t\t[!four]",
		["one", "two", "three", "four"],
	],
	["a space before a tab in a list", "1. a\n\n \t\t[!fake]\n\n   \t[!real]", ["real"]],
	[
		"a quote goes on wherever its next mark stands",
		"> a\n\t> [!one]\n\n> > a\n> \t> [!two]\n\n\t> [!fake]",
		["one", "two"],
	],
	["a tab right after a quote in a quote", "> > a\n> \t[!fake]\n\n> [!real]", ["real"]],
	["a line with only a tab does not end a paragraph", "a\n\t\n\t[!one]\n\n> a\n> \t\n> \t[!two]", ["one", "two"]],
	["a line with only spaces ends a paragraph", "a\n    \n\t[!fake]\n\n> a\n>   \n> \t[!fake]\n\n[!real]", ["real"]],
	["a line with only a tab, in a list", "- a\n\t\n\t    [!fake]\n\t\n\t- [!real]", ["real"]],
];

describe("document callouts: context exclusions", () => {
	for (const [name, source, expected] of [...exclusions, ...lists]) {
		it(name, () => assert.deepEqual(ids(source), expected));
		it(`${name} (CRLF)`, () => assert.deepEqual(ids(source.replaceAll("\n", "\r\n")), expected));
	}

	it("every existing whole-document callback uses the same exclusions", () => {
		for (const [, source, expected] of [...exclusions, ...lists]) {
			const found: string[] = [];
			forEachCalloutToken(source, (rawId) => found.push(rawId));
			assert.deepEqual(found, expected, source);
		}
	});

	it("discovery reads unknown ids without mutating the known-id set", () => {
		const known = new Set(["note"]);
		assert.deepEqual(scanStringForUnknownCallouts("[!note] [!novel] %%[!fake]%%", known), ["novel"]);
		assert.deepEqual(Array.from(known), ["note"]);
	});
});

describe("document callouts: source roles, syntax and positions", () => {
	it("accepts one to six heading markers and repeated separator whitespace", () => {
		for (let count = 1; count <= 6; count++) {
			for (const indent of ["", " ", "  ", "   "]) {
				const [match] = Array.from(iterateDocumentCallouts(`${indent}${"#".repeat(count)} \t  [!note] title`));
				assert.equal(match?.token.role, "heading");
				assert.equal(match?.token.headingLevel, count);
			}
		}
	});

	it("does not invent headings from malformed markers or hashes in prose", () => {
		for (const source of ["####### [!note]", "#[!note]", "text # [!note]", "## title [!note]", "> # [!note]"]) {
			assert.deepEqual(roles(source), [["note", "inline"]], source);
		}
	});

	it("needs the callout right after the quote mark and one space at most", () => {
		for (const source of [">[!note]", "> [!note]", "  >  > [!note]", ">>[!note]", "- item\n    > [!note]"]) {
			assert.deepEqual(roles(source), [["note", "regular"]], source);
		}
		for (const source of [">  [!note]", ">  >   [!note]", "- >   [!note]"]) {
			assert.deepEqual(roles(source), [["note", "inline"]], source);
		}
	});

	it("reads a block callout only on the first line of a quote", () => {
		assert.deepEqual(roles("> [!one]\n> [!two]\n>\n> [!three]\n>> [!four]\n>> [!five]\n\n> [!six]"), [
			["one", "regular"],
			["two", "inline"],
			["three", "inline"],
			["four", "regular"],
			["five", "inline"],
			["six", "regular"],
		]);
	});

	it("leaves out what a comment or an HTML tag holds, also over several lines", () => {
		const source = "a <!-- [!one]\n[!two] --> [!three] <a\ntitle='[!four]'>[!five]</a>";
		assert.deepEqual(roles(source), [
			["three", "inline"],
			["five", "inline"],
		]);
	});

	it("reads the block callouts of every nested item, also right under each other", () => {
		for (const between of ["\n", "\n\n"]) {
			const source = ["- a", "\t- > [!one]", "\t- > [!two]", "\t- > [!three]"].join(between);
			assert.deepEqual(
				roles(source),
				["one", "two", "three"].map((id) => [id, "regular"]),
			);
		}
	});

	it("keeps heading title pills, but native block titles stay native", () => {
		assert.deepEqual(roles("## [!heading] title [!inline]\n> [!block] title [!native]"), [
			["heading", "heading"],
			["inline", "inline"],
			["block", "regular"],
		]);
	});

	it("keeps original spelling and all metadata while identity ignores it", () => {
		const source = "😀 [!  Custom   TYPE |one|two] [!empty|]";
		const entries = Array.from(iterateDocumentCallouts(source));
		assert.equal(entries[0]?.token.rawId, "  Custom   TYPE ");
		assert.equal(calloutIdentity(entries[0].token.rawId), "custom-type");
		assert.equal(entries[0]?.token.metadata, "one|two");
		assert.equal(entries[0]?.token.from, 3);
		assert.equal(entries[1]?.token.hasMetadata, true);
		for (const { token } of entries)
			assert.equal(source.slice(token.from, token.to), `[!${token.rawId}|${token.metadata}]`);
	});

	it("returns absolute UTF-16 offsets through blank lines, CRLF and emoji", () => {
		const source = "😀\r\n\r\n  ## [!heading]\r\n[!one][!two]";
		const entries = Array.from(iterateDocumentCallouts(source));
		assert.deepEqual(
			entries.map((entry) => [entry.lineIndex, entry.lineOffset]),
			[
				[2, 6],
				[3, 23],
				[3, 23],
			],
		);
		for (const { token, lineOffset } of entries)
			assert.equal(source.slice(lineOffset + token.from, lineOffset + token.to), `[!${token.rawId}]`);
		assert.equal(entries[0]?.token.role, "heading");
	});

	it("preserves open and nested payload usage semantics and literal payload bytes", () => {
		const source = "[!outer]{outer `}` %% } %% [!inner]{text}} [!open]{unfinished";
		const entries = Array.from(iterateDocumentCallouts(source));
		assert.deepEqual(
			entries.map(({ token }) => token.rawId),
			["outer", "inner", "open"],
		);
		assert.equal(entries[0]?.token.content?.text, "outer `}` %% } %% [!inner]{text}");
		assert.equal(entries[2]?.token.contentOpen, true);
		assert.equal(
			Array.from(iterateDocumentCallouts(source, { inlineContent: false }))[0]?.token.content,
			undefined,
		);
	});

	it("rejects empty ids, multiline tokens, and malformed nested brackets", () => {
		assert.deepEqual(ids("[!] [! ] [!|metadata] [!bad\nid] [!nested[bracket]] [!valid]"), ["valid"]);
	});

	it("malformed block headers do not hide a later valid inline reference", () => {
		assert.deepEqual(roles("> [!broken[nested]] and [!real]"), [["real", "inline"]]);
	});

	it("comments cannot turn a middle-of-line token into a heading or block", () => {
		assert.deepEqual(roles("# %%hidden%% [!note]\n> %%hidden%% [!note]"), [
			["note", "inline"],
			["note", "inline"],
		]);
	});

	it("line parser uses the same inline exclusions", () => {
		for (const [, source, expected] of exclusions.filter(([, source]) => !source.includes("\n"))) {
			assert.deepEqual(
				scanLineForCalloutTokens(source).map((token) => token.rawId),
				expected,
				source,
			);
		}
	});

	it("finds a callout after a tab in a quote, when the line is read alone", () => {
		// The tab may be the indentation of a list that this line does not show.
		for (const [line, role] of [
			["> \t- a [!note]", "inline"],
			[">\t- a [!note]", "inline"],
			["> \t> [!note]", "regular"],
			["> \t[!note]", "inline"],
		] as const) {
			assert.deepEqual(
				scanLineForCalloutTokens(line).map((token) => [token.rawId, token.role]),
				[["note", role]],
				line,
			);
		}
	});

	it("handles deeply malformed token openings without repeated suffix scans", () => {
		assert.deepEqual(ids("[!".repeat(20000) + "valid]"), ["valid"]);
	});

	it("reads a line of thousands of bullets only once", () => {
		const started = performance.now();
		assert.deepEqual(ids("- ".repeat(50000) + "[!valid]" + "\n".repeat(50000)), ["valid"]);
		assert.ok(performance.now() - started < 5000, "it took too long");
	});

	it("yields empty and excluded lines for cooperative scans and keeps generators independent", () => {
		const first = iterateDocumentCalloutLines("%%\n[!fake]\n%%\n[!real]");
		const initial = first.next();
		assert.equal(initial.done, false);
		if (initial.done) throw new Error("Missing first line");
		assert.equal(initial.value.lineIndex, 0);
		assert.deepEqual(ids("[!separate]"), ["separate"]);
		assert.deepEqual(
			Array.from(first).map((line) => line.tokens.map((token) => token.rawId)),
			[[], [], ["real"]],
		);
		assert.equal(Array.from(iterateDocumentCalloutLines("\n".repeat(10000))).length, 10001);
	});
});

describe("autocomplete context uses document exclusions even for unfinished tokens", () => {
	const hidden = (source: string, lineIndex: number) => {
		const lines = source.split("\n"),
			line = lines[lineIndex]!;
		return isCalloutTokenInCode({
			line,
			tokenIndex: line.indexOf("[!"),
			lineIndex,
			lineAt: (index) => lines[index]!,
			lineCount: lines.length,
		});
	};
	it("rejects a trigger inside a multiline comment", () => assert.equal(hidden("%%\n[!unclosed\n%%", 1), true));
	it("rejects a trigger inside a multiline code span closed below the cursor", () =>
		assert.equal(hidden("text ``\n[!unclosed\n``", 1), true));
	it("rejects top-level indented code", () => assert.equal(hidden("    [!unclosed", 0), true));
	it("accepts list continuation indentation", () => assert.equal(hidden("- item\n    [!unclosed", 1), false));
	it("accepts a second loose nested item", () => assert.equal(hidden("- a\n\n\t- b\n\n\t- [!unclosed", 4), false));
});
