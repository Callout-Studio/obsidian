/**
 * tests/layoutWordsCSS.test.ts — the stylesheet half of `hide-title`, `hide-icon`
 * and `end-icon`.
 *
 * What a browser makes of these rules is the real Obsidian's to say
 * (`e2e/stories/layoutWords.e2e.ts`). Here is what a browser would not complain about:
 * a rule that is too light, a word that is somebody else's, a rule that reaches a
 * callout nobody wrote a word on, a site that got a rule it cannot draw.
 */
import assert from "node:assert";
import { describe, it } from "node:test";
import {
	definition,
	flattenNesting,
	harness,
	must,
	parseRules,
	themedHarness,
	valueOf,
	type CssRule,
	type Harness,
} from "./support/cssInjectorHarness";
import { NO_INDENT } from "../src/manager/css/alignmentCSS";
import { layoutBlockCSS, layoutTokenCSS } from "../src/manager/css/layoutWordsCSS";
import { metadataWordSelector } from "../src/manager/css/metadataColorCSS";
import { WEB_BLOCK_WEIGHT, type WebBlockSite } from "../src/manager/css/webBlockCSS";
import { LAYOUT_WORDS, type LayoutWord } from "../src/utils/metadataLayout";
import { chooseBlockAlignment } from "../src/utils/blockStyleChoice";
import { specificityOf } from "../src/utils/cssSpecificity";

const block = (over: Partial<Parameters<typeof layoutBlockCSS>[0]> = {}): string =>
	layoutBlockCSS({ words: LAYOUT_WORDS, weight: 1, important: " !important", aligned: null, page: "live", ...over });

const rulesOf = (css: string): CssRule[] => parseRules(flattenNesting(css));

const themeOf = (h: Harness, aligned?: boolean): string => {
	if (aligned !== undefined) {
		chooseBlockAlignment(h.registry.settings, aligned);
	}
	return h.injector.generateLayoutCSS();
};

describe("whose the words are", () => {
	it("no rule at all is left of a word that a snippet styles", () => {
		const css = themeOf(themedHarness("", [`.callout[data-callout-metadata~="hide-icon"] { opacity: 0.5; }`]));
		assert.ok(!css.includes("hide-icon"));
		assert.ok(css.includes("hide-title") && css.includes("end-icon"));
	});

	it("none of the words means no css", () => {
		assert.strictEqual(block({ words: [] }), "");
		assert.strictEqual(layoutTokenCSS([]), "");
	});

	it("the switch for colours has no say: a word acts because it is written", () => {
		const h = harness();
		h.registry.settings.metadataColors.enabled = false;
		assert.ok(h.injector.generateLayoutCSS().includes("hide-title"));
	});
});

describe("every rule is about a word", () => {
	for (const [name, css] of [
		["block", block()],
		["heading and inline", layoutTokenCSS(LAYOUT_WORDS)],
	] as const) {
		it(name, () => {
			const rules = rulesOf(css);
			assert.ok(rules.length > 5);
			for (const rule of rules) {
				assert.ok(rule.selector.includes("data-callout-metadata"), rule.selector);
			}
		});
	}

	it("a word alone does not bring in the others", () => {
		for (const word of LAYOUT_WORDS) {
			const css = block({ words: [word] }) + layoutTokenCSS([word]);
			for (const other of LAYOUT_WORDS) assert.strictEqual(css.includes(`"${other}"`), other === word, other);
		}
	});
});

describe("a block callout", () => {
	/** The heaviest rule a callout gets from its own definition, inside its title or content. */
	const own = (weight: number): number => weight + 1;

	it("outweighs the callout's own rules at any weight", () => {
		for (const weight of [1, 4]) {
			for (const rule of rulesOf(block({ weight }))) {
				if (rule.selector.startsWith(":where(") || rule.selector.includes(".cm-callout")) continue;
				const base = rule.selector.split(" > ")[0] ?? "";
				assert.ok(specificityOf(base)[1] > own(weight), rule.selector);
			}
		}
	});

	const contentPadding = (css: string, word: LayoutWord): boolean =>
		rulesOf(css).some(
			(rule) =>
				rule.selector.includes(metadataWordSelector([word])) &&
				rule.selector.endsWith("> .callout-content") &&
				valueOf(rule, "padding-inline-start")?.startsWith(NO_INDENT) === true,
		);
	const obsidianIndent = (css: string, word: LayoutWord): boolean =>
		rulesOf(css).some(
			(rule) =>
				rule.selector.includes(metadataWordSelector([word])) &&
				rule.selector.endsWith("> .callout-content") &&
				valueOf(rule, "--callout-content-indent") === NO_INDENT,
		);

	for (const word of LAYOUT_WORDS) {
		it(`${word}: no indent is left, neither Obsidian's nor the setting's`, () => {
			for (const aligned of [true, false, undefined]) {
				const css = themeOf(harness(), aligned);
				assert.ok(obsidianIndent(css, word), `Obsidian's, aligned ${String(aligned)}`);
				assert.strictEqual(contentPadding(css, word), aligned === true, `the setting's, ${String(aligned)}`);
			}
		});
	}

	it("a title is hidden from the eye only, so a screen reader still says it", () => {
		const hidden = rulesOf(block()).filter((rule) => rule.selector.endsWith("> .callout-title-inner"));
		assert.strictEqual(hidden.length, 1);
		assert.match(valueOf(must(hidden[0]), "clip-path") ?? "", /^inset\(50%\)/);
		assert.ok(!hidden[0]?.props.some((prop) => prop === "display" || prop === "visibility"));
	});
});

describe("a bar without its title", () => {
	it("is as high as one with a title, whatever room the user gave it", () => {
		const heights = rulesOf(layoutTokenCSS(["hide-title"]))
			.filter((rule) => rule.selector.includes("cs-heading-callout"))
			.map((rule) => valueOf(rule, "min-height") ?? "");
		const height = heights.join("");
		for (const part of ["1lh", "--cs-heading-pad-top", "--cs-heading-pad-bottom"]) assert.ok(height.includes(part));
	});
});

describe("on a published site", () => {
	const site = (page: WebBlockSite): string => block({ page, weight: WEB_BLOCK_WEIGHT, important: "" });

	it("only what the site writes on the element itself is forced", () => {
		for (const page of ["publish", "garden"] as const) {
			for (const rule of rulesOf(site(page))) {
				for (const decl of rule.decls.filter((d) => d.includes("!important"))) {
					assert.match(decl, /^display:/, rule.selector);
				}
			}
		}
	});

	it("nothing of the note editor is there", () => {
		for (const page of ["publish", "garden", "quartz"] as const) assert.ok(!site(page).includes("cm-"));
		assert.ok(block().includes("cm-callout"));
	});

	it("Quartz folds its own way, so there a callout that folds keeps its title", () => {
		const css = site("quartz");
		assert.ok(!css.includes("-webkit-line-clamp"));
		assert.ok(css.includes(":not(.is-collapsible)"));
		assert.ok(!css.includes("!important"));
		assert.ok(!css.includes("--callout-content-indent"));
	});

	it("all three sites and the tokens get every word, whatever the vault's snippets style", () => {
		const h = themedHarness("", [`.callout[data-callout-metadata~="hide-icon"] { opacity: 0.5; }`]);
		const defs = [definition()];
		for (const page of ["publish", "garden", "quartz"] as const) {
			const css = h.injector.generateWebBlockCSS(defs, page, () => ({ kind: "site" }));
			for (const word of LAYOUT_WORDS) assert.ok(css.includes(`"${word}"`), `${page} ${word}`);
		}
		const tokens = h.injector.generateWebTokenCSS(defs);
		for (const word of LAYOUT_WORDS) assert.ok(tokens.includes(`"${word}"`), word);
		assert.ok(!tokens.includes(".callout-title"));
	});
});

describe("the vault's sheet", () => {
	it("has the words after the colours, for blocks, headings and inline", () => {
		const css = harness().injector.generateLayoutCSS();
		for (const part of [
			".callout[data-callout]",
			".cs-heading-callout[data-callout]",
			".cs-inline-callout[data-callout]",
		]) {
			assert.ok(css.includes(part), part);
		}
	});
});
