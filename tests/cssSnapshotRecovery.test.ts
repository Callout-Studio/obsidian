/**
 * tests/cssSnapshotRecovery.test.ts — reading callouts back from CSS this
 * plugin wrote.
 *
 * Releases 2.10.0 to 3.3.0 could export `callout-studio-custom.css` into a
 * vault's snippets folder, so the file outlives the export: for a user whose
 * settings are gone, pasting it into the Callout Manager import is what is
 * left. There is no export to call, so the CSS below is written out as those
 * releases wrote it.
 *
 * The other CSS a user can have is the plugin's live stylesheet, which the
 * startup snapshot keeps. The last suite makes that one for real.
 */
import assert from "node:assert";
import { describe, it } from "node:test";
import { parseCalloutManagerExport } from "../src/utils/calloutCssParse";
import { planCalloutManagerImport } from "../src/utils/calloutManagerImport";
import type { UserImageIcon } from "../src/types";
import { definition, harness, must } from "./support/cssInjectorHarness";

/** A rule of the global style, which names the built-ins with nothing to bring back. */
const GLOBAL_RULE = `
.callout[data-callout="note"] > .callout-title > .callout-icon {
  margin-inline-end: 0 !important;
}
`;

/** One ID's colours: the light block with its icon, then the dark block. */
const colourRules = (id: string, icon = "lucide-pencil"): string => `
.callout[data-callout="${id}"] {
  --callout-color: #8a2be2 !important;
  --cs-accent: #8a2be2 !important;
  --callout-icon: ${icon} !important;
}

.theme-dark .callout[data-callout="${id}"] {
  --callout-color: #c79bff !important;
  --cs-accent: #c79bff !important;
}
`;

/**
 * What is drawn over the pencil, under every ID at once. `content` is the
 * emoji, or empty where a picture or a library glyph follows it.
 */
const drawingRules = (content: string, ...ids: string[]): string => `
@media screen {
${ids.map((id) => `.callout[data-callout="${id}"] > .callout-title > .callout-icon::after`).join(",\n")} {
  content: "${content}" !important;
  display: inline-block !important;
}
}
`;

/** The snippet of one callout with a second ID, in the order it was written. */
const snippet = (drawing: string, id = "quiet", alias = "hush"): string =>
	GLOBAL_RULE + colourRules(id) + drawingRules(drawing, id, alias) + colourRules(alias);

const recovered = (css: string, id: string) =>
	must(
		parseCalloutManagerExport(css).find((entry) => entry.id === id),
		`entry for ${id}`,
	);

const WIDE_PICTURE: UserImageIcon = {
	id: "img-pic",
	name: "banner.svg",
	format: "svg",
	svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 30"><rect width="90" height="30"/></svg>',
	width: 90,
	height: 30,
	monochrome: true,
	rev: 1,
	addedAt: 1,
};

describe("an exported snippet read back: the colour", () => {
	it("is the light one, not the dark one written after it", () => {
		assert.strictEqual(recovered(snippet("🔥"), "quiet").color, "#8a2be2");
	});

	it("is the light one wherever the dark rule stands", () => {
		const [entry] = parseCalloutManagerExport(`
			.theme-dark .callout[data-callout="x"] { --callout-color: #c79bff; }
			.callout[data-callout="x"] { --callout-color: #8a2be2; }
		`);
		assert.strictEqual(entry?.color, "#8a2be2");
	});

	it("is the dark one when there is no other", () => {
		const [entry] = parseCalloutManagerExport(
			'.theme-dark .callout[data-callout="x"] { --callout-color: #c79bff; }',
		);
		assert.strictEqual(entry?.color, "#c79bff");
	});
});

describe("an exported snippet read back: the icon", () => {
	it("is the emoji, under every ID, not the pencil that holds its place", () => {
		for (const id of ["quiet", "hush"]) {
			assert.deepStrictEqual(recovered(snippet("🔥"), id).icon, { type: "emoji", value: "🔥" });
		}
	});

	it("is left out for a picture, which the file cannot give back", () => {
		assert.strictEqual(recovered(snippet(""), "quiet").icon, undefined);
	});

	it("stays a pencil when the callout really has one", () => {
		assert.deepStrictEqual(recovered(colourRules("quiet"), "quiet").icon, { type: "lucide", value: "pencil" });
	});

	it("is not replaced by a drawing unless it is that pencil", () => {
		const css = colourRules("quiet", "lucide-star") + drawingRules("🔥", "quiet");
		assert.deepStrictEqual(recovered(css, "quiet").icon, { type: "lucide", value: "star" });
	});

	it("is left out when the drawing is blank, or longer than a backup accepts", () => {
		for (const value of ["   ", "a".repeat(201)]) {
			assert.strictEqual(recovered(snippet(value), "quiet").icon, undefined);
		}
	});

	it("reads an emoji that CSS had to escape", () => {
		const css = colourRules("quiet") + drawingRules('\\"\\\\\\a b', "quiet");
		assert.deepStrictEqual(recovered(css, "quiet").icon, { type: "emoji", value: '"\\\nb' });
	});
});

describe("an exported snippet imported into a vault", () => {
	it("brings back the ID, the light colour and the emoji, without a complaint", () => {
		const fresh = harness();
		const entries = parseCalloutManagerExport(snippet("🔥", "deep-work", "focus"));
		const { toApply, issues } = planCalloutManagerImport(entries, fresh.registry);
		assert.deepStrictEqual(issues, []);
		fresh.registry.applyCalloutManagerImport(toApply);

		// The file holds no name, and no word that the two IDs are one callout.
		const back = must(fresh.registry.get("deep-work"), "the callout");
		assert.strictEqual(back.displayName, "Deep work");
		assert.deepStrictEqual(back.icon, { type: "emoji", value: "🔥" });
		assert.strictEqual(back.colorLight, "#8a2be2");
		assert.ok(fresh.registry.get("focus"), "the second ID, as a callout of its own");
	});

	it("keeps the icon of a callout that is still there, if the file cannot give it back", () => {
		const h = harness();
		h.registry.setUserImages([WIDE_PICTURE]);
		h.registry.add(definition({ id: "quiet", icon: { type: "image", value: "img-pic" } }));

		const { toApply } = planCalloutManagerImport(parseCalloutManagerExport(snippet("")), h.registry);
		h.registry.applyCalloutManagerImport(toApply);

		assert.deepStrictEqual(h.registry.get("quiet")?.icon, { type: "image", value: "img-pic" });
	});
});

describe("the plugin's own stylesheet read back", () => {
	const mine = [
		definition({ id: "teal", icon: { type: "lucide", value: "star" }, colorLight: "#008080" }),
		definition({ id: "rose", icon: { type: "lucide", value: "heart" }, colorLight: "#e0115f" }),
	];

	/** A rule for each callout, then the fallback, as the live sheet orders them. */
	const liveSheet = (fallbackId: string): string => {
		const h = harness();
		for (const def of mine) h.registry.add({ ...def });
		h.registry.settings.fallbackCalloutId = fallbackId;
		const all = h.registry.getAll();
		return [...all.map((def) => h.css.generateCalloutCSS(def)), h.css.generateFallbackCSS(all)].join("\n\n");
	};

	it("gives no callout the fallback's colour or icon", () => {
		for (const fallbackId of ["note", "teal"]) {
			const css = liveSheet(fallbackId);
			assert.ok(css.includes(":not(:where("), "the fallback rule names the callouts it is not for");
			for (const def of mine) {
				const entry = recovered(css, def.id);
				assert.deepStrictEqual(
					[entry.color, entry.icon?.value],
					[def.colorLight, def.icon.value],
					`${def.id}, with ${fallbackId} as the fallback`,
				);
			}
		}
	});

	it("reads nothing for a name that a rule leaves out", () => {
		const css = '.callout:not([data-callout="tip"]) { --callout-color: 255, 0, 0; }';
		assert.deepStrictEqual(parseCalloutManagerExport(css), []);
	});

	it("still reads the names beside a negation", () => {
		const css =
			'.callout:not([data-callout="a"]):is([data-callout="quiet"]), .callout[data-callout="hush"] ' +
			"{ --callout-color: 1, 2, 3; }";
		assert.deepStrictEqual(
			parseCalloutManagerExport(css).map((entry) => [entry.id, entry.color]),
			[
				["quiet", "#010203"],
				["hush", "#010203"],
			],
		);
	});

	it("reads a name with a quote in it as that name, not as another callout's", () => {
		// As the plugin writes them: the quote escaped, inside double quotes.
		const css =
			'.callout[data-callout="bug\'s"] { --callout-color: 1, 2, 3; }' +
			'.callout[data-callout="a\\"b"] { --callout-color: 4, 5, 6; }';
		assert.deepStrictEqual(
			parseCalloutManagerExport(css).map((entry) => [entry.id, entry.color]),
			[
				["bug's", "#010203"],
				['a"b', "#040506"],
			],
		);
	});

	it("takes `body:not(.theme-dark)` for the light theme", () => {
		const css =
			'body:not(.theme-dark) .callout[data-callout="quiet"] { --callout-color: 1, 2, 3; }' +
			'.theme-dark .callout[data-callout="quiet"] { --callout-color: 4, 5, 6; }';
		assert.strictEqual(recovered(css, "quiet").color, "#010203");
	});
});
