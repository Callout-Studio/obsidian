/**
 * Where a block callout's text starts (`manager/css/alignmentCSS.ts`). These
 * tests inspect the CSS contract rather than pretending the fake DOM can measure
 * text; that it paints what it should, in the oldest and the newest Obsidian, is
 * in e2e/stories/globalStyle.e2e.ts.
 *
 * - **Under the title, chosen.** The title and the content share one inline
 *   offset: the icon width, its trailing margin and the title gap must be the
 *   same lengths the content uses, in either writing direction.
 * - **Under the icon, chosen.** The indent of Obsidian 1.16 and of any theme goes.
 * - **Nothing chosen.** The place is Obsidian's, so nothing here moves it, and a
 *   callout with no icon or a wide one says its own indent in Obsidian's terms.
 */
import assert from "node:assert";
import { describe, it } from "node:test";
import { buildSnippetCss } from "../src/manager/cssSnippetExport";
import type { CalloutDefinition, PluginSettings, UserImageIcon } from "../src/types";
import { chooseBlockAlignment } from "../src/utils/blockStyleChoice";
import { splitSelectorList } from "../src/utils/selectorText";
import { asObsidian, TEXT_UNDER_ICON, TEXT_UNDER_TITLE } from "./support/asObsidian";
import { definition, harness, parseRules, ruleFor, valueOf, type CssRule } from "./support/cssInjectorHarness";

const ALIGN_LENGTHS = ["--cs-align-icon-inline-size", "--cs-align-icon-gap", "--cs-align-title-gap"] as const;

function onlyRuleWith(css: string, property: string): CssRule {
	const rules = parseRules(css).filter((rule) => rule.props.includes(property));
	assert.strictEqual(rules.length, 1, `expected one ${property} rule`);
	const rule = rules[0];
	assert.ok(rule);
	return rule;
}

function assertRegisteredLengths(css: string): void {
	for (const name of ALIGN_LENGTHS) {
		const block = css.match(new RegExp(`@property ${name} \\{([^}]*)\\}`))?.[1];
		assert.ok(block, `missing registration for ${name}`);
		assert.match(block, /syntax:\s*"<length>";/);
		assert.match(block, /inherits:\s*true;/);
		assert.match(block, /initial-value:\s*0px;/);
	}
}

function picture(): UserImageIcon {
	return {
		id: "img-banner",
		name: "banner.svg",
		format: "svg",
		svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 30"/>',
		width: 90,
		height: 30,
		monochrome: false,
		rev: 1,
		addedAt: 1,
	};
}

describe("Align content with title", () => {
	it("leaves native title and content geometry alone while nothing is chosen", () => {
		const { css } = harness();
		// Obsidian widened its own gap in 1.16, to exactly the one its text is indented by.
		for (const [version, gap] of [
			[TEXT_UNDER_ICON, "0.15em"],
			[TEXT_UNDER_TITLE, "0px"],
		] as const) {
			const out = asObsidian(version, () => css.generateGlobalStyleCSS());
			assert.doesNotMatch(out, /@property --cs-align-/);
			assert.ok(
				!parseRules(out).some(
					(rule) =>
						rule.props.some((property) => property.startsWith("--cs-align-")) ||
						rule.props.includes("padding-inline-start") ||
						rule.props.includes("column-gap") ||
						rule.props.includes("inline-size"),
				),
			);
			assert.strictEqual(
				valueOf(onlyRuleWith(out, "margin-inline-end"), "margin-inline-end"),
				`var(--cs-regular-icon-gap, ${gap}) !important`,
				version,
			);
		}
	});

	it("puts the text under the icon where that was chosen, and touches only the content", () => {
		const { registry, css } = harness();
		chooseBlockAlignment(registry.settings, false);
		for (const version of [TEXT_UNDER_ICON, TEXT_UNDER_TITLE]) {
			const out = asObsidian(version, () => css.generateGlobalStyleCSS());
			const content = onlyRuleWith(out, "padding-inline-start");
			assert.ok(content.selector.includes('[data-callout="note"] > .callout-content'));
			assert.deepStrictEqual(content.decls, ["padding-inline-start: 0 !important"]);
			assert.doesNotMatch(out, /--cs-align-/);
		}
	});

	it("draws a chosen place the same in every version", () => {
		const { registry, css } = harness();
		chooseBlockAlignment(registry.settings, true);
		assert.strictEqual(
			asObsidian(TEXT_UNDER_ICON, () => css.generateGlobalStyleCSS()),
			asObsidian(TEXT_UNDER_TITLE, () => css.generateGlobalStyleCSS()),
		);
	});

	it("shares root-computed lengths between title and content at a different content scale", () => {
		const { registry, css } = harness();
		registry.settings.globalStyle.alignContentWithTitle = true;
		registry.settings.globalStyle.contentScale = 0.75;
		const out = css.generateGlobalStyleCSS();
		assertRegisteredLengths(out);

		const root = onlyRuleWith(out, ALIGN_LENGTHS[0]);
		const icon = onlyRuleWith(out, "inline-size");
		const title = onlyRuleWith(out, "column-gap");
		const content = onlyRuleWith(out, "padding-inline-start");
		assert.ok(root.selector.includes('[data-callout="note"]'));
		assert.strictEqual(valueOf(root, ALIGN_LENGTHS[0]), "var(--icon-size, 1.2em) !important");
		assert.strictEqual(valueOf(root, ALIGN_LENGTHS[1]), "var(--cs-regular-icon-gap, 0.15em) !important");
		assert.strictEqual(valueOf(root, ALIGN_LENGTHS[2]), "var(--size-4-1, 4px) !important");
		assert.strictEqual(valueOf(content, "font-size"), undefined);
		assert.strictEqual(valueOf(onlyRuleWith(out, "font-size"), "font-size"), "0.75em !important");

		// These are logical properties. The browser maps inline-start to left
		// for LTR and right for RTL; both directions use these same three lengths.
		assert.strictEqual(valueOf(icon, "inline-size"), `var(${ALIGN_LENGTHS[0]}) !important`);
		assert.strictEqual(valueOf(icon, "margin-inline-end"), `var(${ALIGN_LENGTHS[1]}) !important`);
		assert.strictEqual(valueOf(title, "column-gap"), `var(${ALIGN_LENGTHS[2]}) !important`);
		assert.strictEqual(
			valueOf(content, "padding-inline-start"),
			`calc(${ALIGN_LENGTHS.map((name) => `var(${name})`).join(" + ")}) !important`,
		);
		for (const direction of ["ltr", "rtl"] as const) {
			const physicalStart = direction === "ltr" ? "left" : "right";
			const physicalEnd = direction === "ltr" ? "right" : "left";
			for (const rule of [icon, title, content]) {
				assert.ok(!rule.props.includes(`margin-${physicalEnd}`));
				assert.ok(!rule.props.includes(`padding-${physicalStart}`));
			}
		}
	});

	it("matches a wide picture's painted width for its id and alias", () => {
		const { registry, css } = harness();
		registry.settings.globalStyle.alignContentWithTitle = true;
		registry.setUserImages([picture()]);
		const def = definition({
			id: "banner",
			aliases: ["wide alias"],
			icon: { type: "image", value: "img-banner" },
		});
		registry.add(def);
		const out = css.generateCalloutCSS(def);
		const expectedWidth = "calc(var(--icon-size, 1.2em) * 3.000)";
		for (const id of ["banner", "wide-alias"]) {
			const base = `.callout[data-callout="${id}"]`;
			assert.strictEqual(valueOf(ruleFor(out, base), ALIGN_LENGTHS[0]), `${expectedWidth} !important`);
			// The ID and its alias share one painted rule (one copy of the
			// artwork); each still has to be in its selector list.
			const paintedRules = parseRules(out).filter(
				(rule) =>
					splitSelectorList(rule.selector)
						.map((part) => part.trim())
						.includes(`${base} > .callout-title > .callout-icon::after`) &&
					rule.at.includes("@media screen") &&
					rule.props.includes("width"),
			);
			assert.strictEqual(paintedRules.length, 1);
			const painted = paintedRules[0];
			assert.ok(painted);
			assert.strictEqual(valueOf(painted, "width"), `${expectedWidth} !important`);
		}
	});

	it("removes the indent for a hidden icon, including an alias", () => {
		const { registry, css } = harness();
		registry.settings.globalStyle.alignContentWithTitle = true;
		registry.setUserImages([picture()]);
		const def = definition({
			id: "bare",
			aliases: ["bare alias"],
			icon: { type: "image", value: "img-banner" },
			hideIcon: true,
		});
		const out = css.generateCalloutCSS(def);
		for (const id of ["bare", "bare-alias"]) {
			const base = `.callout[data-callout="${id}"]`;
			assert.strictEqual(valueOf(ruleFor(out, base), ALIGN_LENGTHS[0]), undefined);
			assert.strictEqual(
				valueOf(ruleFor(out, `${base} > .callout-content`), "padding-inline-start"),
				"0 !important",
			);
		}
	});

	it("includes the typed lengths in standalone CSS exports", () => {
		const { registry, injector } = harness();
		registry.settings.globalStyle.alignContentWithTitle = true;
		registry.add(definition({ id: "exported" }));
		const out = buildSnippetCss({ registry, cssInjector: injector });
		assertRegisteredLengths(out);
		assert.ok(
			parseRules(out).some(
				(rule) =>
					rule.selector.includes('[data-callout="exported"] > .callout-content') &&
					rule.props.includes("padding-inline-start"),
			),
		);
	});
});

/**
 * Obsidian 1.16 indents every text by a square icon and its gap, through a
 * variable that is there to be set. A callout whose title starts elsewhere says
 * so in it, and everything around and inside that callout stays as it was.
 */
describe("A callout whose title starts elsewhere, while nothing is chosen", () => {
	const INDENT = "--callout-content-indent";
	const bare = definition({ id: "bare", aliases: ["bare alias"], hideIcon: true });
	const wide = definition({ id: "wide", icon: { type: "image", value: "img-banner" } });

	function drawn(def: CalloutDefinition, choose: (settings: PluginSettings) => void = () => {}): string {
		const { registry, css } = harness();
		registry.setUserImages([picture(), { ...picture(), id: "img-square", width: 30 }]);
		registry.add(def);
		choose(registry.settings);
		return css.generateCalloutCSS(def);
	}

	it("has no indent without an icon, under each of its names", () => {
		const content = onlyRuleWith(drawn(bare), "--cs-indent-inside");
		assert.deepStrictEqual(
			splitSelectorList(content.selector).map((part) => part.trim()),
			["bare", "bare-alias"].map((id) => `.callout[data-callout="${id}"] > .callout-content`),
		);
		assert.strictEqual(valueOf(content, INDENT), "0px");
	});

	it("is indented by the width its picture is painted in, unless a theme set the indent", () => {
		assert.strictEqual(
			valueOf(ruleFor(drawn(wide), '.callout[data-callout="wide"] > .callout-content'), INDENT),
			"var(--cs-indent-around, calc(calc(var(--cs-regular-icon-size, var(--icon-size, 1.2em)) * 3.000) + var(--size-4-2, 8px)))",
		);
	});

	it("gives the callouts inside it the indent that was around it", () => {
		const out = drawn(bare);
		const [around, , inside] = parseRules(out).filter((rule) =>
			rule.decls.some((decl) => decl.includes("-indent")),
		);
		assert.deepStrictEqual(around?.decls, [`--cs-indent-around: var(${INDENT})`]);
		// Weightless, so a theme that sets the variable on every callout still does.
		assert.match(inside?.selector ?? "", /^:where\(.* > \.callout-content \.callout\)$/);
		assert.deepStrictEqual(inside?.decls, [`${INDENT}: var(--cs-indent-inside)`]);
	});

	it("needs nothing with a square icon, or once a place was chosen", () => {
		const square = definition({ id: "square", icon: { type: "image", value: "img-square" } });
		for (const def of [definition(), square]) assert.ok(!drawn(def).includes(INDENT), def.id);
		for (const aligned of [true, false]) {
			for (const def of [bare, wide]) {
				const out = drawn(def, (settings) => chooseBlockAlignment(settings, aligned));
				assert.ok(!out.includes(INDENT), `${def.id}, aligned: ${aligned}`);
			}
		}
	});

	it("goes for an unknown callout too, which is drawn with the fallback's icon", () => {
		const { registry, css } = harness();
		registry.add(bare);
		const fallback = (): CssRule[] =>
			parseRules(css.generateFallbackCSS(registry.getAll())).filter((rule) => rule.props.includes(INDENT));
		assert.deepStrictEqual(fallback(), [], "the default fallback has an ordinary icon");
		registry.settings.fallbackCalloutId = "bare";
		const [content] = fallback();
		assert.ok(content);
		assert.match(content.selector, /^\.callout:not\(/);
		assert.strictEqual(valueOf(content, INDENT), "0px");
		chooseBlockAlignment(registry.settings, true);
		assert.deepStrictEqual(fallback(), []);
	});
});
