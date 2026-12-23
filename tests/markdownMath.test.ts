/**
 * tests/markdownMath.test.ts — a callout inside a formula is not a callout.
 *
 * Obsidian draws `$[!tip]$` as math. If the plugin took that `[!tip]` for a
 * callout, replacing one callout with another across the notes would change the
 * formula. The two halves of the promise:
 *
 *   - what is inside a formula is neither counted nor changed;
 *   - a price is not a formula, so the callout after "$5" still counts.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { App } from "obsidian";
import { DEFAULT_SETTINGS } from "../src/constants";
import { iterateDocumentCalloutLines, iterateDocumentCallouts } from "../src/editor/documentCallouts";
import { iterateMarkdownSourceLines } from "../src/editor/markdownExclusions";
import { chooseInsertForm, chooseWrapForm, type FormSettings } from "../src/editor/smartCallout";
import { unwrapCalloutAtCursor } from "../src/editor/unwrapAnyCallout";
import { scanCalloutOccurrences, scanCalloutOccurrencesAsync } from "../src/usage/scanCalloutOccurrences";
import { scanIdNoteStats } from "../src/utils/idNoteStats";
import { convertPortableCallouts } from "../src/utils/portableCallouts";
import {
	convertCalloutsToPlainTextInVault,
	countCalloutUsages,
	countCalloutUsagesMap,
	countMetadataWordUsages,
	normalizeFoldMarkersInVault,
	replaceCalloutIdsInVault,
	replaceCalloutTitlesInVault,
	replaceMetadataWordInVault,
	scanStringForUnknownCallouts,
} from "../src/utils/vaultCalloutScanner";
import { MATH_NOTES, UNFINISHED_NOTES } from "./support/mathNotes";
import { asEditor, selectionEditor } from "./support/selectionEditor";

const NOTES = [...MATH_NOTES, ...UNFINISHED_NOTES];

const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
before(() => {
	Object.defineProperty(globalThis, "window", { configurable: true, value: globalThis });
});
after(() => {
	if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
	else Reflect.deleteProperty(globalThis, "window");
});

const ids = (source: string): string[] => Array.from(iterateDocumentCallouts(source), ({ token }) => token.rawId);
const realOnes = (source: string): string[] => Array.from(source.matchAll(/\[!real\]/g), () => "real");

function vault(source: string): { app: App; read: () => string } {
	let text = source;
	const file = { path: "note.md" };
	const app = {
		vault: {
			getMarkdownFiles: () => [file],
			getAbstractFileByPath: (path: string) => (path === file.path ? file : null),
			cachedRead: () => Promise.resolve(text),
			read: () => Promise.resolve(text),
			process: (_file: unknown, transform: (source: string) => string) => {
				text = transform(text);
				return Promise.resolve(text);
			},
		},
	} as unknown as App;
	return { app, read: () => text };
}

describe("a callout inside a formula is not counted", () => {
	for (const [name, source] of NOTES) {
		it(name, () => assert.deepEqual(ids(source), realOnes(source)));
		it(`${name} (CRLF)`, () => assert.deepEqual(ids(source.replaceAll("\n", "\r\n")), realOnes(source)));
	}

	it("by the sidebar, the usage counts and the search for unknown callouts alike", async () => {
		for (const [name, source] of NOTES) {
			const { app } = vault(source);
			const count = realOnes(source).length;
			assert.equal(scanCalloutOccurrences("note.md", source).length, count, name);
			assert.equal((await scanCalloutOccurrencesAsync("note.md", source, () => true))?.length, count, name);
			assert.equal((await countCalloutUsages(app, ["fake", "real"])).totalCount, count, name);
			assert.equal((await countCalloutUsagesMap(app, ["fake"])).get("fake")?.totalCount ?? 0, 0, name);
			const stats = await scanIdNoteStats(app, ["fake", "real"]);
			assert.equal(stats.get("fake")?.uses.count ?? 0, 0, name);
			assert.equal(stats.get("real")?.uses.count ?? 0, count, name);
			assert.deepEqual(scanStringForUnknownCallouts(source, new Set()), count ? ["real"] : [], name);
		}
	});
});

describe("a callout inside a formula is not changed", () => {
	it("when one callout is replaced with another in all notes", async () => {
		for (const [name, source] of NOTES) {
			const v = vault(source);
			const changed = await replaceCalloutIdsInVault(v.app, ["fake", "real"], "new");
			assert.equal(changed, realOnes(source).length, name);
			assert.equal(v.read(), source.replaceAll("[!real]", "[!new]"), name);
		}
	});

	const formulas = [
		"a $[!old|red]$ b",
		"$$[!old|red]$$",
		"$$\n> [!old|red]- Old title\n## [!old|red] Old title\n$$",
		"> $$\n> [!old|red]- Old title\n> $$",
	];
	const callout = "costs $5\n\n> [!old|red]- Old title\n> body for $10";
	const note = [...formulas, callout].join("\n\n");
	const writers: Array<[name: string, run: (app: App) => Promise<unknown>, after: string]> = [
		["id", (app) => replaceCalloutIdsInVault(app, ["old"], "new"), callout.replace("[!old", "[!new")],
		[
			"title",
			(app) => replaceCalloutTitlesInVault(app, ["old"], "Old title", "New title"),
			callout.replace("Old title", "New title"),
		],
		["fold mark", (app) => normalizeFoldMarkersInVault(app, ["old"], "+"), callout.replace("]-", "]+")],
		["color word", (app) => replaceMetadataWordInVault(app, "red", "blue"), callout.replace("|red", "|blue")],
		[
			"whole callout, turned into plain text",
			(app) => convertCalloutsToPlainTextInVault(app, ["old"]),
			"costs $5\n\nOld title\nbody for $10",
		],
	];
	for (const [name, run, after] of writers) {
		it(`by any writer: ${name}`, async () => {
			const v = vault(note);
			await run(v.app);
			assert.equal(v.read(), [...formulas, after].join("\n\n"));
		});
	}

	it("when it is in the title of a callout that is turned into plain text", async () => {
		const v = vault("> [!old] see $[!old]$ here\n> $$\n> [!old]\n> $$\n> b [!old] c");
		await convertCalloutsToPlainTextInVault(v.app, ["old"]);
		assert.equal(v.read(), "see $[!old]$ here\n$$\n[!old]\n$$\nb old c");
	});

	it("when the callout around it is unwrapped", () => {
		const unwrap = (source: string): string => {
			const ed = selectionEditor(source);
			unwrapCalloutAtCursor(asEditor(ed));
			return ed.valueWithCursor();
		};
		assert.equal(unwrap("## [!old] A $[!old]$ ⎸b"), "## A $[!old]$ ⎸b");
		assert.equal(unwrap("a $[!o⎸ld]$ b"), "a $[!o⎸ld]$ b");
	});

	it("and its color word is not counted", async () => {
		assert.deepEqual(await countMetadataWordUsages(vault(note).app, "red"), { fileCount: 1, totalCount: 1 });
	});
});

describe("a pill beside a formula and prices", () => {
	// Without the `$` of the formula, the two prices look like one more formula.
	const notes = [
		"**US$5** and $x$ [!tip]{sale} costs 6$",
		"| a | b | c | d |\n| - | - | - | - |\n| $5 | $x$ | [!tip]{sale} | 6$ |",
	];

	it("keeps its own text", () => {
		for (const note of notes) {
			const [found] = Array.from(iterateDocumentCallouts(note));
			assert.equal(found?.token.content?.text, "sale", note);
		}
	});

	it("keeps it when its callout is turned into plain text", async () => {
		for (const [source, plain] of [
			[notes[0]!, "**US$5** and $x$ sale costs 6$"],
			[`> [!tip] ${notes[0]!}`, "**US$5** and $x$ sale costs 6$"],
		] as const) {
			const v = vault(source);
			await convertCalloutsToPlainTextInVault(v.app, ["tip"]);
			assert.equal(v.read(), plain);
		}
	});

	it("keeps it when callouts are converted to standard Markdown", () => {
		for (const note of notes) {
			assert.equal(convertPortableCallouts(note).content, note.replace("[!tip]{sale}", "sale"));
		}
	});
});

describe("Wrap in callout and Insert empty callout inside a formula", () => {
	const settings: FormSettings = {
		headingCallouts: { ...DEFAULT_SETTINGS.headingCallouts, enabled: true },
		inlineCallouts: { enabled: true, allowContent: true },
	};
	const wrap = (source: string): string => chooseWrapForm(asEditor(selectionEditor(source)), settings).kind;
	const insert = (source: string): string => chooseInsertForm(asEditor(selectionEditor(source)), settings).kind;

	it("write no heading callout and no pill there", () => {
		assert.equal(wrap("$$\n# a⎸ b\n$$"), "block");
		assert.equal(wrap("a $x + «y» + z$ b"), "block");
		assert.equal(insert("a $x + ⎸y$ b"), "block");
	});

	it("not at a line break in the formula either", () => {
		for (const source of [
			"a $x +⎸\ny$ b",
			"a $x +\n⎸y$ b",
			"> a $x +\n> ⎸y$ b",
			"⎸$$\nx\n$$",
			"$$⎸\nx\n$$",
			"$$\nx\n$$⎸",
		])
			assert.equal(insert(source), "block", source);
	});

	it("write a pill at the edge of a formula, and around a whole one", () => {
		for (const source of ["$x^2$⎸", "⎸$x^2$", "$$x$$⎸", "a $x$⎸ b"]) assert.equal(insert(source), "inline", source);
		// The braces of a formula need no partner, so they do not end the pill.
		assert.equal(wrap("So «$f = \\left\\{ x \\right.$ holds» for all x"), "inline");
		assert.equal(wrap("## Say «if $\\{$ opens» here"), "inline");
		assert.equal(wrap("a «cost $5} and» b"), "block");
	});

	it("write them beside a price, as in any text", () => {
		assert.equal(wrap("# costs $5⎸"), "heading");
		assert.equal(wrap("costs $5 «today» and $10"), "inline");
		assert.equal(insert("costs $5 ⎸ and $10"), "inline");
		assert.equal(wrap("**US$5** and $x$ «sale» costs 6$"), "inline");
		assert.equal(wrap("costs $5 «$6» today"), "inline");
	});

	it("write no pill that would itself end a formula", () => {
		// In "$HOME and [!tip]{$" the last dollar has no space before it any more.
		assert.equal(wrap("Use $HOME and «$PATH» now"), "block");
		assert.equal(wrap("It costs $5, or «$x» if you pay later"), "block");
		assert.equal(wrap("run $HOME\nthen «$PATH» now"), "block");
		assert.equal(wrap("## Use $HOME and «$PATH» now"), "heading");
		assert.equal(insert("Use $HOME or ⎸$PATH"), "block");
		assert.equal(wrap("run $HOME\n\nthen «$PATH» now"), "inline");
	});
});

describe("the search for formulas", () => {
	it("hands on every line once, in order, and as the lexer made it", () => {
		for (const [name, source] of NOTES) {
			const lines = Array.from(
				iterateDocumentCalloutLines(source),
				({
					tokens: _tokens,
					withoutMath,
					startsInMath: _s,
					endsInMath: _e,
					mathBlock: _b,
					html: _h,
					...line
				}) => {
					assert.equal(withoutMath.length, line.visible.length, name);
					return line;
				},
			);
			assert.deepEqual(lines, Array.from(iterateMarkdownSourceLines(source)), name);
		}
	});

	it("keeps the place of a callout beside a formula", () => {
		const source = "😀 $x$ [!one]\n$$\ny\n$$\n> [!two] $z$";
		const found = Array.from(iterateDocumentCallouts(source), ({ token, lineOffset }) =>
			source.slice(lineOffset + token.from, lineOffset + token.to),
		);
		assert.deepEqual(found, ["[!one]", "[!two]"]);
	});

	// A search that goes back over the text it has read needs minutes for these.
	const times = 50000;
	const many = (text: string): string => text.repeat(times);
	const long: Array<[name: string, source: string]> = [
		...["$5 ", "$$ $", "[ $5 ", "[[ $5 ", "*a $5 ", "_a **b $5 ", "<a $5 ", "\\\\$ ", "| $5 ", "[a]($5 "].map(
			(part): [string, string] => [`"${part}" again and again`, many(part)],
		),
		["links that never end", `$5 ${many("[a](b ")}`],
		["brackets in brackets", `${many("[")}$x${many("]")}`],
		["a price in each of many brackets", `${many("[ $5 ")}${many("]")}`],
		["a dollar in each of many brackets", `${many("[ $a ")}${many("]")}`],
		["stars, one after the other", `$5 ${many("*****")}`],
		["bold texts that never end", `$5 ${many("_a ")}___`],
		["bold texts with nothing in them", `$5 ${many("** ")}`],
		["comments that never end", `$5 ${many("a <!-- b ")}`],
		["comments between brackets", `$5 ${many("[a <!-- b] ")}-->`],
		["addresses in addresses", `$5 ${many("[a](b")} c${many(")")}`],
		["addresses between brackets", `$5 [${many('"https://example.com/a",')}]`],
		["one long address between brackets", `$5 [${many("http://a")}]`],
		["a list in a list, again and again", `${many("+ ")}$5${many("\nx")}`],
		["links with an address, one after the other", `$5 ${many("[https://a.com](b),")}`],
		["a rule with something after it", `$5\n***${many(" ")}x`],
		["a table row after many spaces", `a | $5\n${many(" ")}x`],
		["an HTML tag with many spaces", `$5\n\n<a${many(" ")}b`],
		["an empty block that is never closed", `- $$\n${many("\n")}`],
		["many blocks that are never closed", many("- $$\n")],
	];
	for (const [name, source] of long) {
		it(`does not slow down: ${name}`, () => {
			const started = performance.now();
			assert.deepEqual(ids(`${source}\n\n[!real]`), ["real"]);
			assert.ok(performance.now() - started < 5000, "it took too long");
		});
	}
});
