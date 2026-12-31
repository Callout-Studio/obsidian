/**
 * tests/otherAppsStylesheet.test.ts — the one stylesheet for all apps that show
 * Markdown and are not Obsidian (`src/manager/otherApps/stylesheet.ts`).
 *
 * The rules are tested as text. That they paint a page as intended was checked
 * in Chromium and WebKit, on the pages of VS Code and One Markdown; nothing here
 * can repeat that.
 */
import assert from "node:assert";
import { describe, it } from "node:test";
import "./support/fakeDom";
import { DEFAULT_SETTINGS } from "../src/constants";
import type { WebBlockArtwork } from "../src/manager/css/webBlockCSS";
import { noteCopy } from "../src/manager/otherApps/noteCopy";
import { otherAppsStylesheet } from "../src/manager/otherApps/stylesheet";
import type { CalloutDefinition, PluginSettings, UserImageIcon } from "../src/types";
import {
	chooseBlockAlignment,
	chooseBlockRadius,
	type BlockLook,
	type DrawnBlock,
} from "../src/utils/blockStyleChoice";
import { definition, must, parseRules, valueOf, type CssRule } from "./support/cssInjectorHarness";

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M2 2h20v20H2z"/></svg>';
const MASK: WebBlockArtwork = { kind: "mask", svg: SVG };

/** How Obsidian draws a block callout before 1.16, and from it on. */
const OLD: DrawnBlock = {
	radius: 4,
	aligned: false,
	padding: { top: 12, end: 12, bottom: 12, start: 24 },
	line: { width: 0, opacity: 0 },
};
const NEW: DrawnBlock = {
	radius: 8,
	aligned: true,
	padding: { top: 16, end: 16, bottom: 16, start: 16 },
	line: { width: 1, opacity: 0.05 },
};

interface Options {
	settings?: (s: PluginSettings) => void;
	artwork?: (def: CalloutDefinition) => WebBlockArtwork;
	drawn?: DrawnBlock;
}

function sheet(
	defs: CalloutDefinition[],
	{ settings = () => {}, artwork = () => MASK, drawn = OLD }: Options = {},
): string {
	const all = structuredClone(DEFAULT_SETTINGS);
	settings(all);
	return otherAppsStylesheet(defs, all, drawn, artwork);
}

const rules = (defs: CalloutDefinition[], options?: Options): CssRule[] => parseRules(sheet(defs, options));

/** The rule with everything that one callout says about itself. */
const look = (all: CssRule[], address: string): CssRule =>
	must(
		all.find((r) => r.selector.startsWith(`:is(a[href*="${address}"]`)),
		`the look of ${address}`,
	);

/** Every name of a look, so that none of them is inherited from a callout around it. */
const LOOK = [
	"--cs-accent-light",
	"--cs-accent-dark",
	"--cs-back-light",
	"--cs-back-dark",
	"--cs-text-light",
	"--cs-text-dark",
	"--cs-sweep-light",
	"--cs-sweep-dark",
	"--cs-line",
	"--cs-name-fill",
	"--cs-icon",
	"--cs-icon-paint",
	"--cs-icon-mask",
	"--cs-icon-width",
	"--cs-icon-room",
];

describe("CSS for other apps — a callout's own look", () => {
	it("says all of it, also what the callout does not have", () => {
		const all = rules([definition({ id: "plain" })]);
		const plain = look(all, "#callout:plain+");
		assert.deepStrictEqual(plain.props, LOOK);
		assert.strictEqual(valueOf(plain, "--cs-accent-light"), "51, 102, 153");
		assert.strictEqual(valueOf(plain, "--cs-accent-dark"), "136, 187, 238");
		for (const name of LOOK.slice(2, 8)) {
			assert.strictEqual(valueOf(plain, name), "initial", name);
		}
	});

	it("carries a background, a gradient and a text colour, and the light ones where no dark ones are set", () => {
		const all = rules([
			definition({ id: "both", bgColorLight: "#eeeeff", bgColorDark: "#111133", textColorLight: "#222222" }),
			definition({ id: "light", bgColorLight: "#eeeeff" }),
			definition({ id: "clear", bgColorLight: "#eeeeff", transparentBg: true }),
			definition({
				id: "sweep",
				bgColorLight: "#eeeeff",
				bgGradient: { toColorLight: "#ffeeee", toColorDark: "#331111", angleDeg: 90 },
			}),
		]);
		const both = look(all, "#callout:both+");
		assert.notStrictEqual(valueOf(both, "--cs-back-light"), valueOf(both, "--cs-back-dark"));
		assert.strictEqual(valueOf(both, "--cs-text-dark"), "#222222");
		const light = look(all, "#callout:light+");
		assert.strictEqual(valueOf(light, "--cs-back-dark"), valueOf(light, "--cs-back-light"));
		assert.strictEqual(valueOf(look(all, "#callout:clear+"), "--cs-back-light"), "transparent");
		assert.match(valueOf(look(all, "#callout:sweep+"), "--cs-back-light") ?? "", /^linear-gradient\(.+\) \S/);
	});

	it("draws an icon as a stencil, a picture in its own colours, or a letter", () => {
		const picture = { width: 60, height: 20 } as UserImageIcon;
		const artwork: Record<string, WebBlockArtwork> = {
			mask: MASK,
			picture: { kind: "image", svg: SVG, picture },
			emoji: { kind: "text", text: '💡"' },
			hidden: { kind: "hidden" },
			missing: { kind: "site" },
		};
		const all = rules(
			Object.keys(artwork).map((id) => definition({ id })),
			{ artwork: (def) => must(artwork[def.id], def.id) },
		);
		const icon = (id: string): (string | undefined)[] =>
			LOOK.slice(10).map((name) => valueOf(look(all, `#callout:${id}+`), name)?.replace(/url\(.*\)/, "URL"));
		assert.deepStrictEqual(icon("mask"), ['""', "currentcolor", "URL center / contain no-repeat", "1em", "1.5em"]);
		assert.deepStrictEqual(icon("picture"), ['""', "URL center / contain no-repeat", "none", "1em", "3.5em"]);
		assert.deepStrictEqual(icon("emoji"), ['"💡\\""', "none", "none", "auto", "1.5em"]);
		assert.deepStrictEqual(icon("hidden"), ["none", "none", "none", "0", "0.25em"]);
		assert.deepStrictEqual(icon("missing"), icon("hidden"));
	});

	it("gives a callout that it does not know the fallback callout's look, before all others", () => {
		const defs = [
			definition({ id: "one", colorLight: "#111111" }),
			definition({ id: "two", colorLight: "#222222" }),
		];
		const all = rules(defs, { settings: (s) => (s.fallbackCalloutId = "two") });
		const looks = all.filter((r) => r.props.includes("--cs-icon") && r.props.includes("--cs-accent-light"));
		assert.deepStrictEqual(
			looks.map((r) => [/#callout:[a-z]*/.exec(r.selector)?.[0], valueOf(r, "--cs-accent-light")]),
			[
				["#callout:", "34, 34, 34"],
				["#callout:one", "17, 17, 17"],
				["#callout:two", "34, 34, 34"],
			],
		);
	});

	it("lets a gradient run through the name, and a transparent callout has no line around it", () => {
		const ends = { toColorLight: "#ffeeee", toColorDark: "#331111", angleDeg: 90 };
		const text = { textGradient: true, textToColorLight: "#cc5500", textToColorDark: "#ffaa66" };
		const all = rules([
			definition({ id: "sweep", bgColorLight: "#eeeeff", bgGradient: { ...ends, ...text } }),
			definition({ id: "back", bgColorLight: "#eeeeff", bgGradient: ends }),
			definition({ id: "clear", transparentBg: true }),
		]);
		const says = (id: string): (string | undefined)[] =>
			LOOK.slice(6, 10).map((name) => valueOf(look(all, `#callout:${id}+`), name));
		assert.deepStrictEqual(says("sweep"), [
			"linear-gradient(90deg, #336699, #cc5500)",
			"linear-gradient(90deg, #88bbee, #ffaa66)",
			"1",
			"transparent",
		]);
		assert.deepStrictEqual(says("back"), ["initial", "initial", "1", "currentcolor"]);
		assert.deepStrictEqual(says("clear"), ["initial", "initial", "0", "currentcolor"]);
	});

	it("adds the colours that a word after the pipe can name, and only them", () => {
		const pink = must(
			rules([]).find((r) => r.selector.includes('[href$="=pink"]')),
			"the pink rule",
		);
		assert.deepStrictEqual(pink.props, LOOK.slice(0, 10));
		const off = sheet([], { settings: (s) => (s.metadataColors.enabled = false) });
		assert.doesNotMatch(off, /href\$=/);
	});

	it("moves an icon only for a callout whose icon was adjusted, and then says it for every form", () => {
		const css = sheet([definition({ id: "still" })]);
		assert.doesNotMatch(css, /transform/);
		const moved = rules([definition({ id: "big", iconAdjust: { inline: { offsetX: 0, offsetY: 2, size: 1.5 } } })])
			.filter((r) => r.props.includes("transform"))
			.map((r) => valueOf(r, "transform"));
		assert.deepStrictEqual(moved, ["translate(0px, 2px) scale(1.5)", "none", "none"]);
	});
});

describe("CSS for other apps — the three forms", () => {
	it("takes the dark colours in dark mode, and where the app says that it is dark", () => {
		const uses = rules([]).filter((r) => r.props.includes("--cs-accent"));
		assert.deepStrictEqual(
			uses.map((r) => [r.at.join(), /^:is\(\.vscode-\w+/.exec(r.selector)?.[0] ?? "", valueOf(r, "--cs-accent")]),
			[
				["", "", "var(--cs-accent-light)"],
				["@media (prefers-color-scheme: dark)", "", "var(--cs-accent-dark)"],
				["", ":is(.vscode-light", "var(--cs-accent-light)"],
				["", ":is(.vscode-dark", "var(--cs-accent-dark)"],
			],
		);
	});

	it("writes every colour in the way that all browser engines know", () => {
		const sides = { top: true, right: true, bottom: true, left: true };
		const ends = { toColorLight: "#ffeeee", toColorDark: "#331111", angleDeg: 90 };
		const defs = [definition({ bgColorLight: "#eeeeff", bgColorDark: "#111133", bgGradient: ends })];
		for (const drawn of [OLD, NEW]) {
			for (const borderSides of [sides, DEFAULT_SETTINGS.globalStyle.borderSides]) {
				const css = sheet(defs, {
					drawn,
					settings: ({ globalStyle: gs }) => {
						for (const frame of [gs, gs.heading, gs.inline]) Object.assign(frame, { borderSides });
					},
				});
				assert.doesNotMatch(css, /color-mix|oklch|oklab|rgb\(from|light-dark/);
				// The accent is three numbers, so it is a colour only inside of rgb() or rgba().
				assert.doesNotMatch(css, /(?<!rgba?\()var\(--cs-accent\)/);
			}
		}
	});

	it("gives a box the room and the line that Obsidian draws, until the user adds a border", () => {
		const box = (drawn: DrawnBlock, settings?: Options["settings"]): string =>
			must(
				rules([], { drawn, settings }).find(
					(r) => r.props.includes("padding-block") && r.selector.startsWith(":is(blockquote"),
				),
				"the rule of a box",
			).decls.join("; ");
		assert.match(box(OLD), /padding-block: 12px 12px; padding-inline: 24px 12px; border: 0; border-radius/);
		assert.match(
			box(NEW),
			/padding-inline: 16px 16px; .*border: 1px solid rgba\(.*calc\(0\.05 \* var\(--cs-line\)\)\)/,
		);
		const left = { top: false, right: false, bottom: false, left: true };
		const own = box(NEW, ({ globalStyle: gs }) => Object.assign(gs, { borderSides: left, borderWidth: 4 }));
		assert.match(own, /border: none; border-left: 4px solid rgba\(var\(--cs-accent\), 0\.45\)/);
		assert.doesNotMatch(own, /1px solid/);
	});

	it("finds a callout also in a <span> of its own", () => {
		const callout = look(rules([definition({ id: "tip" })]), "#callout:tip+").selector;
		for (const place of [", > span:first-child > a", "> p:first-child > span:first-child > a"]) {
			assert.ok(callout.includes(place), place);
		}
	});

	it("draws GitHub's alerts as the callouts that they are, with their names and icons", () => {
		const defs = [
			definition({
				id: "note",
				displayName: "הערה",
				iconAdjust: { regular: { offsetX: 0, offsetY: 2, size: 1 } },
			}),
			definition({ id: "tip", displayName: "Tip", aliases: ["hint", "important"], colorLight: "#111111" }),
		];
		const all = rules(defs);
		const name = (word: string): CssRule =>
			must(
				all.find((r) => r.selector.startsWith(`.markdown-alert-${word} `) && r.props.includes("--cs-name")),
				`the name of ${word}`,
			);
		assert.deepStrictEqual(name("note").decls, ['--cs-name: "הערה"', "direction: rtl"]);
		assert.deepStrictEqual(name("important").decls, ['--cs-name: "Important"']);
		assert.match(look(all, "#callout:tip+").selector, /\.markdown-alert-tip, \.markdown-alert-important\)$/);
		// Nobody defined it, so it looks as any callout that the sheet does not know.
		assert.deepStrictEqual(name("caution").props, ["--cs-name"]);
		assert.ok(all.some((r) => r.props.includes("transform") && r.selector.includes(".markdown-alert-note > ")));
	});

	it("still draws every callout as an inline one in a browser without :has()", () => {
		const css = rules([definition({ id: "tip" })]);
		// What such a browser keeps: a rule without `:has()`, or an `:is()` that starts with a plain link.
		const kept = css.filter((r) => !r.selector.includes(":has(") || r.selector.includes(":is(a[href"));
		const has = (prop: string): boolean => kept.some((r) => r.props.includes(prop));
		for (const prop of ["border-radius", "--cs-accent", "--cs-icon", "content"]) assert.ok(has(prop), prop);
	});

	it("takes borders, corners, spacing and sizes from Global callout style", () => {
		const sides = { top: true, right: true, bottom: true, left: true };
		const css = sheet([], {
			settings: ({ globalStyle: gs }) => {
				Object.assign(gs, { borderSides: { ...sides, top: false }, borderWidth: 3, borderRadius: 9 });
				Object.assign(gs, { titleScale: 1.2, contentScale: 0.8 });
				Object.assign(gs.heading, { borderSides: sides, borderWidth: 2, borderRadius: 7, paddingTop: 0.5 });
				Object.assign(gs.inline, { borderSides: sides, borderWidth: 1, borderRadius: 5, fontScale: 1.25 });
			},
		});
		const all = parseRules(css);
		const form = (radius: string): CssRule =>
			must(
				all.find((r) => valueOf(r, "border-radius") === radius),
				`the rule with the radius ${radius}`,
			);
		assert.match(form("9px").decls.join(), /border-left: 3px solid/);
		assert.doesNotMatch(form("9px").decls.join(), /border-top/);
		assert.strictEqual(valueOf(form("9px"), "font-size"), "0.8em");
		assert.strictEqual(valueOf(form("7px"), "padding-block"), "0.5em 0.25em");
		assert.match(form("7px").decls.join(), /border: 2px solid/);
		assert.match(form("5px").decls.join(), /border: 1px solid/);
		assert.strictEqual(valueOf(form("5px"), "font-size"), "1.125em");
		const firstLine = must(
			all.find((r) => r.selector.endsWith("::first-line")),
			"the title of a box",
		);
		assert.strictEqual(valueOf(firstLine, "font-size"), "1.5em");
	});

	it("hides a callout's own word also where the text is aligned to the end", () => {
		const hiding = must(
			rules([]).find((r) => valueOf(r, "text-indent") === "-99em"),
			"the rule that hides the word",
		);
		assert.strictEqual(valueOf(hiding, "text-align"), "start");
	});

	it("puts a name that is read from right to left on the right, where the callout has no title", () => {
		const right = must(
			rules([]).find((r) => valueOf(r, "direction") === "rtl"),
			"the rule for such a name",
		);
		for (const part of ["+heading-name", "+block-name", "+rtl"]) assert.ok(right.selector.includes(part), part);
	});

	it("draws the corners and the place of the text as the vault does, until the user chooses them", () => {
		const box = (drawn: DrawnBlock, settings?: Options["settings"]): BlockLook => {
			const css = sheet([], { drawn, settings });
			const own = must(
				parseRules(css).find(
					(r) => r.selector.startsWith(":is(blockquote") && r.props.includes("border-radius"),
				),
				"the rule of a box",
			);
			const radius = parseFloat(valueOf(own, "border-radius") ?? "");
			return { radius, aligned: /text-indent: calc\(-1/.test(css) };
		};
		for (const drawn of [OLD, NEW, { ...NEW, radius: 0 }]) {
			const natural = { radius: drawn.radius, aligned: drawn.aligned };
			assert.deepStrictEqual(box(drawn), natural);
			// 4 and off are also what is saved while nothing is chosen.
			for (const chosen of [
				{ radius: 4, aligned: false },
				{ radius: 12, aligned: true },
			]) {
				const choose = (s: PluginSettings): void => {
					chooseBlockRadius(s, chosen.radius);
					chooseBlockAlignment(s, chosen.aligned);
				};
				assert.deepStrictEqual(box(drawn, choose), chosen);
			}
			assert.deepStrictEqual(
				box(drawn, (s) => chooseBlockRadius(s, 12)),
				{ ...natural, radius: 12 },
			);
		}
	});
});

describe("CSS for other apps — with a note's copy", () => {
	it("finds each callout by the address that the copy gives it, whatever its ID", () => {
		const ids = ["tip", "my idea", "שאלה", 'a"b', "a+b=c", "a.b", "100%"];
		const defs = ids.map((id) => definition({ id, displayName: id }));
		const css = sheet(defs);
		for (const id of ids) {
			const copy = noteCopy(`# [!${id}] Title\n`, defs, structuredClone(DEFAULT_SETTINGS)) ?? "";
			const address = /\]: (\S+\+)heading/.exec(copy)?.[1];
			assert.ok(address?.startsWith("#callout:"), `${id}: ${copy}`);
			const found = css.split(`[href*="${address}"]`).length - 1;
			assert.ok(found > 0, `${id}: the stylesheet does not know ${address}`);
		}
		// The addresses are all different, so no callout takes the look of another one.
		const addresses = new Set(css.match(/#callout:[^"]+\+/g));
		assert.strictEqual(addresses.size, ids.length);
	});

	it("finds a colour by the word that the copy writes", () => {
		const settings = structuredClone(DEFAULT_SETTINGS);
		settings.customPalettes = [
			{
				id: "cp-1",
				name: "ים כחול",
				colorLight: "#0000ff",
				colorDark: "#8888ff",
				bgColorLight: "#eeeeff",
				bgColorDark: "#111133",
				textColorLight: "#1a1a1a",
				textColorDark: "#dcddde",
			},
		];
		const defs = [definition({ id: "tip", displayName: "Tip" })];
		const copy = noteCopy("[!tip|ים-כחול]\n", defs, settings) ?? "";
		const color = /=(\S+) "Tip"/.exec(copy)?.[1];
		assert.ok(color, copy);
		assert.ok(otherAppsStylesheet(defs, settings, OLD, () => MASK).includes(`[href$="=${color}"]`), color);
	});
});

describe("CSS for other apps — the words that lay a callout out", () => {
	const about = (part: string, options?: Options): CssRule[] =>
		rules([definition({ id: "note" })], options).filter((r) => r.selector.includes(part));

	it("draws a callout whose icon is hidden as one that has none, after every callout's own look", () => {
		const all = rules([definition({ id: "note" })]);
		const at = all.findIndex((r) => r.selector.includes('"+hide-icon"') && r.props.includes("--cs-icon"));
		assert.ok(at > all.findIndex((r) => r.selector.includes("#callout:note+")));
		assert.strictEqual(valueOf(must(all[at]), "--cs-icon"), "none");
		assert.ok(!must(all[at]).props.includes("--cs-accent-light"), "the colour stays the callout's");
	});

	it("leaves no indent, also where the text is aligned with the title", () => {
		for (const drawn of [OLD, NEW]) {
			const { start, end } = drawn.padding;
			const box = must(about('"+hide-icon"', { drawn }).find((r) => r.props.includes("padding-inline")));
			assert.strictEqual(valueOf(box, "padding-inline"), `${start}px ${end}px`);
			assert.ok(about('"+hide-icon"', { drawn }).some((r) => valueOf(r, "text-indent") === "0"));
		}
	});

	it("knows both sides of a line, by what the copy says of it", () => {
		const floats = about('"+line-rtl"').filter(
			(r) => r.props.includes("float") && r.selector.includes('"+end-icon"'),
		);
		const sides = floats.map((r) => [r.selector.includes(':not([href*="+line-rtl"])'), valueOf(r, "float")]);
		assert.ok(sides.some(([ltr, side]) => ltr === true && side === "right"));
		assert.ok(sides.some(([ltr, side]) => ltr === false && side === "left"));
	});

	it("reads every part that the copy writes for them", () => {
		const css = sheet([definition({ id: "note" })]);
		const copy = noteCopy(
			"[!note|hide-title]\n\n# [!note|hide-title a]\n\n# [!note|end-icon] א\n\n> [!note|hide-title b]\n>\n> a\n\n> [!note|hide-icon]\n",
			[definition({ id: "note" })],
			DEFAULT_SETTINGS,
		);
		const parts = new Set(
			[...(copy ?? "").matchAll(/#callout:(\S+)/g)].flatMap((m) => (m[1] ?? "").split("+").slice(1)),
		);
		assert.ok(parts.has("block-untitled-apart") && parts.has("heading-untitled") && parts.has("line-rtl"));
		for (const part of parts) {
			if (part !== "inline") assert.ok(css.includes(`"+${part}"`), part);
		}
	});
});
