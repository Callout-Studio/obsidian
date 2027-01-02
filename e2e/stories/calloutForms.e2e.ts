/**
 * e2e/stories/calloutForms.e2e.ts — how each way of writing a callout is drawn, in
 * Reading view and in Live Preview: what is a callout, which one, and what stays
 * text. See e2e/support/drawing.ts for how a drawing is written down.
 */
import { addCallouts, ownCallout } from "../support/callouts";
import { type Drawings, expectDrawings } from "../support/drawing";
import { closeWelcome } from "../support/firstLaunch";
import { openNote } from "../support/notes";
import { type FormSwitch, switchForm } from "../support/pluginSettings";
import { story } from "../support/story";

/** Obsidian draws a callout's title itself, and there the plugin leaves tokens alone. */
const BLOCK: Drawings = {
	"> [!quiet]\n> text": "<block quiet: Quiet> text",
	"> [!shh]\n> text": "<block shh: Shh> text",
	"> [!quiet|pink] T\n> text": "<block quiet|pink: T> text",
	"> [!mystery] T\n> text": "<block mystery: T> text",
	"> [!quiet]- T\n> text": "<folded block quiet: T>",
	"> [!quiet]+ T\n> text": "<block quiet: T> text",
	"> [!quiet] A [!quiet] title\n> body [!quiet]":
		"<block quiet: A [!quiet] title> body <inline quiet: Library Voice>",
	"> [!quiet] A\n> x\n>> [!note] B\n>> y": "<block quiet: A> x <block note: B> y",
	"> [!note] A\n> [!quiet] x": "<block note: A> <inline quiet: Library Voice> x",
	"> [!note] See [[#[!quiet]]]\n> x": "<block note: See [!quiet]> x",
};

const HEADING: Drawings = {
	"## [!quiet] My title": "<heading quiet: My title>",
	"# [!quiet] One\ntext\n### [!quiet] Three": "<heading quiet: One>\ntext\n<heading quiet: Three>",
	"## [!quiet]My title": "<heading quiet: My title>",
	"## [!quiet] **bold**": "<heading quiet: bold>",
	"## [!quiet] With [!quiet] inside": "<heading quiet: With <inline quiet: Library Voice> inside>",
	"## [!quiet|purple] My title": "<heading quiet|purple: My title>",
	// Its name stands in for a title: the callout's own, or the alias it is written with.
	"## [!quiet]": "<heading quiet: Library Voice>",
	"## [!shh]": "<heading shh: Shh>",
	"## [!QUIET] x": "<heading quiet: x>",
	"## [!plain]": "<heading plain (no icon): Plain>",
	"## [!mystery]": "<heading mystery?: mystery>",
	"## [!mystery] My title": "<heading mystery?: My title>",
	// No heading callouts: escaped, empty, or not at the start.
	"## \\[!quiet] My title": "[!quiet] My title",
	"## [! ] My title": "[! ] My title",
	"## Title with [!quiet]": "Title with <inline quiet: Library Voice>",
	"## **b** [!quiet]": "b <inline quiet: Library Voice>",
	// In a callout it is an ordinary heading that starts with an inline callout.
	"> [!note] A\n> ## [!quiet] x": "<block note: A> <inline quiet: Library Voice> x",
};

const INLINE: Drawings = {
	"see [!quiet] here": "see <inline quiet: Library Voice> here",
	"see [!shh] here": "see <inline shh: Shh> here",
	"see [! quiet ] here": "see <inline quiet: Library Voice> here",
	"see [!plain] here": "see <inline plain (no icon): Plain> here",
	"see [!mystery] here": "see <inline mystery?: mystery> here",
	"[!quiet] a [!quiet|purple] b": "<inline quiet: Library Voice> a <inline quiet|purple: Library Voice> b",
	"word[!quiet]word": "word<inline quiet: Library Voice>word",
	// Obsidian's editor takes the second one for the label of a link, and hides it.
	"[!quiet][!shh]": "<inline quiet: Library Voice><inline shh: Shh>",
	"see [!shh][!quiet|purple][!shh] here":
		"see <inline shh: Shh><inline quiet|purple: Library Voice><inline shh: Shh> here",
	"==mark [!quiet]== *it [!quiet]*": "mark <inline quiet: Library Voice> it <inline quiet: Library Voice>",
	// A line can start with something that holds no callouts, and go on with one.
	"`code` text [!quiet]{x}": "`code` text <inline quiet: x>",
	"`[!quiet]` text [!quiet]": "`[!quiet]` text <inline quiet: Library Voice>",
	"$x$ text [!quiet]": "$…$ text <inline quiet: Library Voice>",
	"%%hidden%% text [!quiet]": {
		reading: "text <inline quiet: Library Voice>",
		"live preview": "%%hidden%% text <inline quiet: Library Voice>",
	},
	"%%\nhidden\n%% text [!quiet]": {
		reading: "text <inline quiet: Library Voice>",
		"live preview": "%%\nhidden\n%% text <inline quiet: Library Voice>",
	},
	"text\n[!quiet] line two": {
		reading: "text <inline quiet: Library Voice> line two",
		"live preview": "text\n<inline quiet: Library Voice> line two",
	},
	"| a | b |\n| - | - |\n| [!quiet] | [!quiet]{x} |": "a b <inline quiet: Library Voice> <inline quiet: x>",
	"- item [!quiet]\n- [ ] task [!quiet]": {
		reading: "item <inline quiet: Library Voice> task <inline quiet: Library Voice>",
		"live preview": "- item <inline quiet: Library Voice>\ntask <inline quiet: Library Voice>",
	},
};

const WITH_TEXT: Drawings = {
	"see [!quiet]{some text} here": "see <inline quiet: some text> here",
	"see [!quiet]{my *own* **words**} here": "see <inline quiet: my own words> here",
	"see [!quiet|pink]{x} here": "see <inline quiet|pink: x> here",
	"see [!plain]{x} here": "see <inline plain (no icon): x> here",
	"see [!quiet]{a {b} c} here": "see <inline quiet: a {b} c> here",
	"see [!quiet]{a `}` b} here": "see <inline quiet: a `}` b> here",
	"[!quiet]{one}[!shh]{two} [!quiet]{three}": "<inline quiet: one><inline shh: two> <inline quiet: three>",
	"[!shh][!quiet]{one}[!shh]": "<inline shh: Shh><inline quiet: one><inline shh: Shh>",
	"[!quiet]{a}{b}": "<inline quiet: a>{b}",
	// No text of its own: the braces are empty, or do not touch the bracket.
	"see [!quiet]{} here": "see <inline quiet: Library Voice> here",
	"see [!quiet] {x} here": "see <inline quiet: Library Voice> {x} here",
	// Not finished yet, so nothing is drawn.
	"see [!quiet]{never closed": "see [!quiet]{never closed",
	"see [!quiet]{one\ntwo} here": {
		reading: "see [!quiet]{one two} here",
		"live preview": "see [!quiet]{one\ntwo} here",
	},
};

const TEXT: Drawings = {
	"a \\[!quiet] b [!quiet] c": "a [!quiet] b <inline quiet: Library Voice> c",
	"a [!quiet] b \\[!quiet] c": "a <inline quiet: Library Voice> b [!quiet] c",
	"a \\[!quiet]{x} b [!quiet]{y} c": "a [!quiet]{x} b <inline quiet: y> c",
	"a `\\[!quiet]` b [!quiet] c": "a `\\[!quiet]` b <inline quiet: Library Voice> c",
	"see `[!quiet]` here": "see `[!quiet]` here",
	"see $[!quiet]$ here": "see $…$ here",
	// Obsidian's editor ends inline code with its line, and takes the second backtick for a new start.
	"`code\nmore` [!quiet]": {
		reading: "`code more` <inline quiet: Library Voice>",
		"live preview": "`code`\nmore`[!quiet]`",
	},
	"$$\n[!quiet]\n$$": "$…$",
	"[!quiet](https://example.com)": "!quiet",
	"[[Other]] and [[Other|[!quiet] x]]": "Other and [!quiet] x",
	"```\n## [!quiet] x\n[!quiet]\n```": {
		reading: "`## [!quiet] x [!quiet]`",
		"live preview": "## [!quiet] x\n[!quiet]",
	},
	"%%\n## [!quiet] x\n\nsee [!quiet]\n%%\n\nend [!quiet]": {
		reading: "end <inline quiet: Library Voice>",
		"live preview": "%%\n[!quiet] x\nsee [!quiet]\n%%\nend <inline quiet: Library Voice>",
	},
};

const LINKS: Drawings = {
	"[[Other#[!quiet] My Title]]": {
		reading: "Other > <link quiet>My Title",
		"live preview": "Other#<link quiet>My Title",
	},
	"[[Other#[!quiet] My Title|Read this]]": "<link quiet>Read this",
	"[[#[!quiet] My Title]]": "<link quiet>My Title",
	"[[#[!quiet]]]": "<link quiet>Library Voice",
	"[[#[!shh]]]": "<link shh>Shh",
	"`code` [[#[!shh]]]": "`code` <link shh>Shh",
	"[[#[!quiet]|Quiet]]": "<link quiet>Quiet",
	"[[#[!plain]]]": "<link plain (no icon)>Plain",
	"[[#[!mystery]]]": "<link mystery?>mystery",
	"[[#[!quiet] A#Sub|Read this]]": "Read this",
	"![[Other]]": "<heading quiet: My Title>\nSee <inline quiet: x> and [!quiet]",
};

/** The same note with one of the plugin's settings off. */
const SWITCHED_OFF: { setting: FormSwitch; drawings: Drawings }[] = [
	{
		setting: ["headingCallouts", "enabled"],
		drawings: {
			"## [!quiet] T [!quiet]": "[!quiet] T <inline quiet: Library Voice>",
			"[[#[!quiet] T|Read]]": "Read",
		},
	},
	{
		setting: ["headingCallouts", "refShowIcon"],
		drawings: { "[[#[!quiet]]]": "Library Voice", "[[#[!quiet] T|Read]]": "Read" },
	},
	{
		setting: ["headingCallouts", "refCleanTitles"],
		drawings: {
			"[[#[!quiet] T]]": { reading: "[!quiet] T", "live preview": "#[!quiet] T" },
			"[[#[!quiet] T|Read]]": "Read",
		},
	},
	{
		setting: ["inlineCallouts", "enabled"],
		drawings: { "## [!quiet] T": "<heading quiet: T>", "see [!quiet]{x}": "see [!quiet]{x}" },
	},
	{
		setting: ["inlineCallouts", "allowContent"],
		drawings: { "see [!quiet]{x}": "see <inline quiet: Library Voice>{x}" },
	},
];

story("Every way to write a callout", () => {
	it("starts with callouts of its own", async () => {
		await closeWelcome();
		await openNote("Other.md", "## [!quiet] My Title\n\nSee [!quiet]{x} and \\[!quiet]\n", "reading");
		await addCallouts(ownCallout("quiet", "Library Voice", ["shh"]), {
			...ownCallout("plain", "Plain"),
			hideIcon: true,
		});
	});

	it("draws block callouts", () => expectDrawings(BLOCK));
	it("draws heading callouts", () => expectDrawings(HEADING));
	it("draws inline callouts", () => expectDrawings(INLINE));
	it("draws inline callouts with text of their own", () => expectDrawings(WITH_TEXT));
	it("leaves what is not a callout", () => expectDrawings(TEXT));
	it("draws links to heading callouts, and embedded notes", () => expectDrawings(LINKS));

	it("draws what each setting leaves on", async () => {
		for (const { setting, drawings } of SWITCHED_OFF) {
			await switchForm(setting, false);
			await expectDrawings(drawings);
			await switchForm(setting, true);
		}
	});
});
