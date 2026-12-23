/**
 * tests/editorThemeNames.test.ts — the editor's note on a callout the theme
 * names only in part (issue #84).
 *
 * Such a callout stays editable, but a block callout written with a claimed
 * name looks the way the theme draws it, not like the preview. The editor says
 * so under the IDs field, as a note and never a block on saving.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { t } from "../src/i18n";
import { definition } from "./support/discoveryHarness";
import { openEditor } from "./support/editorWindow";

/**
 * What the open window says under the IDs of a callout with these `aliases`.
 *
 * `themeIds` is what the theme's text names; `drawn` is what the claim check
 * published as the theme's (the registry's owned set). They differ when a rule
 * sits behind an option that is off, or changes nothing on screen.
 */
function messageFor(themeIds: string[], aliases: string[], drawn: string[] = themeIds): string {
	const callout = definition({ id: "описание", displayName: "Описание", aliases });
	return openEditor({ data: { callouts: [callout] }, edit: "описание", themeIds, themeClaims: drawn }).idMessage()[0];
}

describe("the callout editor on a name the theme draws", () => {
	it("names the claimed names and the theme", () => {
		// A sentence that names the theme: a wide message, drawn under the label.
		assert.equal(
			messageFor(["description"], ["вид", "description"]),
			t("editor.namesFromTheme", { theme: "Fixture", names: "[!description]" }),
		);
	});

	it("says nothing when the theme names none of them", () => {
		assert.equal(messageFor(["infobox"], ["вид"]), "");
	});

	it("says nothing for a name the theme names but does not draw", () => {
		// Catppuccin restates core's own icon for every built-in, and Retroma
		// keeps its types behind an option: the text names them, the page does
		// not show them, and this plugin paints them. The note would be false.
		assert.equal(messageFor(["description"], ["вид", "description"], []), "");
	});

	it("calls a taken id the user's own when the theme does not draw it", () => {
		// A new callout named `note`: the built-in has it. Only when the theme
		// really draws Note is "your theme supplies it" the right reason —
		// otherwise the message names whose id it is.
		const newNote = (themeClaims: string[]): string => {
			const h = openEditor({ themeIds: ["note"], themeClaims });
			h.name("Note");
			return h.idMessage()[0];
		};
		assert.equal(newNote([]), t("editor.idBuiltInStock", { id: "note", name: "Note" }));
		assert.equal(newNote(["note"]), t("editor.idFromTheme", { theme: "Fixture" }));
	});

	it("says Obsidian draws a built-in's stock alias while the theme claims its id", () => {
		// Quote with an alias of the user's own is not the theme's outright, but
		// `[!cite]` is left to Obsidian (the stylesheet's own per-name answer),
		// so it is not one of the names that keep this design.
		const h = openEditor({ edit: "quote", themeIds: ["quote"], themeClaims: ["quote"] });
		h.addId("q");
		assert.equal(
			h.idMessage()[0],
			t("editor.namesFromThemeAndObsidian", { theme: "Fixture", names: "[!quote]", stock: "[!cite]" }),
		);
	});
});
