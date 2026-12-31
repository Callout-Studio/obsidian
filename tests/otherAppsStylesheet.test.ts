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
import { chooseBlockAlignment, chooseBlockRadius, type BlockLook } from "../src/utils/blockStyleChoice";
import { definition, must, parseRules, valueOf, type CssRule } from "./support/cssInjectorHarness";

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M2 2h20v20H2z"/></svg>';
const MASK: WebBlockArtwork = { kind: "mask", svg: SVG };

/** How Obsidian draws a block callout before 1.16, and from it on. */
const OLD: BlockLook = { radius: 4, aligned: false };
const NEW: BlockLook = { radius: 8, aligned: true };

interface Options {
	settings?: (s: PluginSettings) => void;
	artwork?: (def: CalloutDefinition) => WebBlockArtwork;
	drawn?: BlockLook;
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
	"--cs-icon",
	"--cs-icon-paint",
	"--cs-icon-mask",
	"--cs-icon-width",
];

describe("CSS for other apps — a callout's own look", () => {
	it("says all of it, also what the callout does not have", () => {
		const all = rules([definition({ id: "plain" })]);
		const plain = look(all, "#callout:plain+");
		assert.deepStrictEqual(plain.props, LOOK);
		assert.strictEqual(valueOf(plain, "--cs-accent-light"), "#336699");
		assert.strictEqual(valueOf(plain, "--cs-accent-dark"), "#88bbee");
		for (const name of ["--cs-back-light", "--cs-back-dark", "--cs-text-light", "--cs-text-dark"]) {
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
			LOOK.slice(6).map((name) => valueOf(look(all, `#callout:${id}+`), name)?.replace(/url\(.*\)/, "URL"));
		assert.deepStrictEqual(icon("mask"), ['""', "currentcolor", "URL center / contain no-repeat", "1em"]);
		assert.deepStrictEqual(icon("picture"), ['""', "URL center / contain no-repeat", "none", "3em"]);
		assert.deepStrictEqual(icon("emoji"), ['"💡\\""', "none", "none", "1.25em"]);
		assert.deepStrictEqual(icon("hidden"), ["none", "none", "none", "0em"]);
		assert.deepStrictEqual(icon("missing"), icon("hidden"));
	});

	it("gives a callout that it does not know the fallback callout's look, before all others", () => {
		const defs = [
			definition({ id: "one", colorLight: "#111111" }),
			definition({ id: "two", colorLight: "#222222" }),
		];
		const all = rules(defs, { settings: (s) => (s.fallbackCalloutId = "two") });
		const looks = all.filter((r) => r.props.includes("--cs-icon"));
		assert.deepStrictEqual(
			looks.map((r) => [/#callout:[a-z]*/.exec(r.selector)?.[0], valueOf(r, "--cs-accent-light")]),
			[
				["#callout:", "#222222"],
				["#callout:one", "#111111"],
				["#callout:two", "#222222"],
			],
		);
	});

	it("adds the colours that a word after the pipe can name, and only them", () => {
		const pink = must(
			rules([]).find((r) => r.selector.includes('[href$="=pink"]')),
			"the pink rule",
		);
		assert.deepStrictEqual(pink.props, LOOK.slice(0, 6));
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
	it("takes the dark colours in dark mode, and where VS Code's own theme says so", () => {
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
		const box = (drawn: BlockLook, settings?: Options["settings"]): BlockLook => {
			const css = sheet([], { drawn, settings });
			const own = must(
				parseRules(css).find((r) => r.selector.startsWith("blockquote") && r.props.includes("border-radius")),
				"the rule of a box",
			);
			const radius = parseFloat(valueOf(own, "border-radius") ?? "");
			return { radius, aligned: /text-indent: calc\(-1/.test(css) };
		};
		for (const drawn of [OLD, NEW, { radius: 0, aligned: true }]) {
			assert.deepStrictEqual(box(drawn), drawn);
			// 4 and off are also what is saved while nothing is chosen.
			for (const chosen of [OLD, { radius: 12, aligned: true }]) {
				const choose = (s: PluginSettings): void => {
					chooseBlockRadius(s, chosen.radius);
					chooseBlockAlignment(s, chosen.aligned);
				};
				assert.deepStrictEqual(box(drawn, choose), chosen);
			}
			assert.deepStrictEqual(
				box(drawn, (s) => chooseBlockRadius(s, 12)),
				{ ...drawn, radius: 12 },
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
