/**
 * tests/editorDraftPreviewId.test.ts — the callout editor's draft reaches the
 * preview pane alone, and nothing else changes before Save.
 *
 * Every draft — a callout of the user's own, a built-in, a new one — is
 * previewed under the reserved placeholder id, as a demo: no note and no
 * settings row uses that id, so they all keep showing the saved callout until
 * Save, and opening, every step and closing rewrite one small sheet
 * (`CSSInjector.repaintPreview`, `releasePreview`). Until 2026-11-06 an
 * existing callout's draft stood over the real callout under its own id: in a
 * vault with 755 callouts each opening and each closing rewrote the whole
 * stylesheet and rebuilt every row of the list, and every open note repainted
 * on every step.
 *
 * The draft says whose it is (`PreviewDraft`: the saved callout it edits, and
 * the id it will carry), for what a callout's look takes from its name rather
 * than its definition: an untouched built-in's colour, which the theme gives
 * it through Obsidian's rule for that id (`CalloutRegistry.standInIdentity`),
 * and the rules a theme, a snippet or Obsidian aims at that name, which the
 * preview borrows (tests/borrowedCalloutRules.test.ts). The stylesheet side of
 * both is pinned in tests/cssInjectorPreviewLayer.test.ts.
 *
 * The editor is opened on the fake DOM (tests/support/editorWindow.ts), which
 * keeps every draft the preview was handed.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PREVIEW_PLACEHOLDER_ID } from "../src/constants";
import { LiveCalloutPreview } from "../src/settings/LiveCalloutPreview";
import { definition } from "./support/discoveryHarness";
import { openEditor } from "./support/editorWindow";

const editorOn = (edit?: string) =>
	openEditor({ data: { callouts: [definition({ id: "בדיקה", displayName: "בדיקה" })] }, edit });

describe("the id the callout editor's draft is previewed under", () => {
	for (const [what, id] of [
		["a callout of your own", "בדיקה"],
		["a built-in too", "note"],
		["a new callout", undefined],
	] as const) {
		it(`is the placeholder for ${what}`, () => {
			assert.equal(editorOn(id).draft()?.id, PREVIEW_PLACEHOLDER_ID);
		});
	}
});

describe("a typed name in the preview", () => {
	it("is followed at once, in the pane: a step there rewrites one small sheet", (test) => {
		const texts: string[] = [];
		test.mock.method(LiveCalloutPreview.prototype, "setText", (text: string) => void texts.push(text));
		editorOn("בדיקה").name("בדיקהא");
		assert.match(texts.at(-1) ?? "", /בדיקהא/);
	});
});

describe("the registry and a draft that stands in for a callout", () => {
	it("hands the stylesheet the draft on the real callout's identity", () => {
		const { registry, draft } = editorOn("note");
		const identity = registry.standInIdentity(draft()!);
		assert.ok(identity);
		assert.equal(identity.id, "note");
		assert.equal(identity.builtIn, true);
		assert.equal(registry.isUnmodifiedBuiltIn(identity), true, "an untouched built-in");
	});

	it("is no stand-in for anything once the window is closed", async () => {
		const h = editorOn("note");
		const draft = h.draft()!;
		await h.cancel();
		assert.equal(h.draft(), null);
		assert.equal(h.registry.standInIdentity(draft), null);
		assert.equal(h.registry.getPreviewDraft(), null);
	});

	it("leaves the saved callout where it is, for the notes and the lists", () => {
		const { registry } = editorOn("בדיקה");
		assert.equal(registry.get("בדיקה"), registry.getReal("בדיקה"));
		assert.ok(registry.getUserDefined().some((def) => def.id === "בדיקה"));
		assert.ok(!registry.getUserDefined().some((def) => def.id === PREVIEW_PLACEHOLDER_ID));
	});
});

describe("the editor's preview slot", () => {
	it("registers every draft as a demo, saying whose it is", () => {
		const h = editorOn("בדיקה");
		h.name("New name");
		assert.deepEqual(h.drafts.at(-1)?.rest, [true, true, { savedId: "בדיקה", id: "new name" }]);
		const created = editorOn();
		assert.deepEqual(created.drafts.at(-1)?.rest, [true, true, { savedId: null, id: null }]);
	});

	it("paints the pane alone at every step, and takes only its sheet down", async () => {
		// The window's CSS injector has nothing but the three calls it may make
		// (tests/support/editorWindow.ts): any other would throw here.
		const h = editorOn("בדיקה");
		h.name("New name");
		assert.deepEqual(new Set(h.painted), new Set(["repaintPreview"]));
		await h.cancel();
		assert.equal(h.painted.at(-1), "releasePreview");
	});

	it("keeps the draft up through Save, so the pane does not fall back to the default before it closes", async () => {
		// The save's pass would find no preview and clear the pane's sheet
		// (tests/cssInjectorPreviewLayer.test.ts pins what the pass keeps).
		const h = editorOn("בדיקה");
		h.name("New name");
		let duringSave: unknown = "Save never changed the registry";
		h.registry.onChange(() => {
			duringSave = h.registry.getPreviewDefinition()?.id;
		});
		await h.save();
		assert.equal(duringSave, PREVIEW_PLACEHOLDER_ID);
		assert.equal(h.registry.getPreviewDefinition(), null);
	});
});
