/**
 * tests/calloutEditorWindow.test.ts — the callout editor used as a person uses
 * it: type, pick, press, and read what the window shows and what is saved.
 *
 * Every case opens the real window on the fake DOM (tests/support/editorWindow.ts)
 * and touches only what is on screen, so the rows can move between files without
 * any of these changing.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PREVIEW_PLACEHOLDER_ID } from "../src/constants";
import { t } from "../src/i18n";
import type { PaletteEditorResult } from "../src/settings/PaletteEditorModal";
import type { CustomPalette } from "../src/types";
import { definition } from "./support/discoveryHarness";
import { openEditor, settle, type EditorWindow } from "./support/editorWindow";

const mine = () => ({ callouts: [definition({ id: "quiet", displayName: "Quiet", aliases: ["hush"] })] });

const PALETTE: PaletteEditorResult = {
	name: "Moss",
	colorLight: "#336633",
	colorDark: "#88bb88",
	bgColorLight: "#e0f0e0",
	bgColorDark: "#203020",
	textColorLight: "#112211",
	textColorDark: "#ddeedd",
};
const moss: CustomPalette = { id: "moss-id", ...PALETTE };

/** The six colors the preview is drawing now. */
const drawn = (h: EditorWindow) => {
	const draft = h.draft();
	assert.ok(draft);
	return [draft.colorLight, draft.colorDark, draft.bgColorLight, draft.bgColorDark];
};

describe("opening the editor", () => {
	it("edits a callout with nothing to save yet, and says so when Save is pressed", async () => {
		const notices: string[] = [];
		(globalThis as { __CS_NOTICES__?: string[] }).__CS_NOTICES__ = notices;
		const h = openEditor({ data: mine(), edit: "quiet" });
		assert.equal(h.titleEl.textContent, t("editor.editCallout"));
		assert.deepEqual(h.ids(), ["*quiet", "hush"]);
		assert.equal(h.nameValue(), "Quiet");
		assert.equal(h.saveButton().textContent, t("editor.saveChanges"));
		assert.equal(h.canSave(), false);
		await h.save();
		assert.deepEqual(notices, [t("editor.noChangesToSave")]);
		assert.equal(h.result(), undefined, "still open");
		delete (globalThis as { __CS_NOTICES__?: string[] }).__CS_NOTICES__;
	});

	it("has the four rows that describe the callout, in order", () => {
		const h = openEditor({ data: mine(), edit: "quiet" });
		assert.deepEqual(
			h.rows().map((row) => row.dataset.csName),
			[t("editor.displayName"), t("editor.calloutIds"), t("editor.colors"), t("editor.icon")],
		);
	});

	it("starts a new callout from the fallback callout's look", () => {
		const fallback = definition({ id: "base", displayName: "Base", colorLight: "#aa0000", colorDark: "#ff5555" });
		const h = openEditor({ data: { callouts: [fallback], settings: { fallbackCalloutId: "base" } as never } });
		assert.equal(h.titleEl.textContent, t("editor.newCallout"));
		assert.equal(h.saveButton().textContent, t("editor.createCallout"));
		assert.equal(h.canSave(), false, "it has no name");
		assert.deepEqual(drawn(h).slice(0, 2), ["#aa0000", "#ff5555"]);
	});

	it("keeps settings that arrive from another device waiting until it closes", async () => {
		const h = openEditor({ data: mine(), edit: "quiet" });
		assert.equal(h.plugin.settingsEditOpen, true);
		await h.cancel();
		assert.equal(h.plugin.settingsEditOpen, false);
		assert.equal(h.result(), null);
		assert.equal(h.contentEl.childNodes.length, 0);
	});
});

describe("the name and the IDs", () => {
	it("moves the main ID with the name and keeps the others", () => {
		const h = openEditor({ data: mine(), edit: "quiet" });
		h.name("Very Quiet!");
		assert.deepEqual(h.ids(), ["*very quiet", "hush"]);
		assert.equal(h.canSave(), true);
		assert.equal(h.draft()?.displayName, "Very Quiet!");
		h.name("🎉");
		assert.deepEqual(h.ids(), ["*very quiet", "hush"], "a name with no letters keeps the ID");
		h.name("");
		assert.deepEqual(h.ids(), ["hush"]);
		assert.equal(h.canSave(), false);
		h.name("Quiet");
		assert.deepEqual(h.ids(), ["*quiet", "hush"]);
		assert.equal(h.canSave(), false, "back where it started");
	});

	it("writes the name from the ID while there is none", () => {
		const h = openEditor();
		h.typeId("big ide");
		assert.equal(h.nameValue(), "Big ide");
		h.addId("big idea");
		assert.equal(h.nameValue(), "Big idea");
		assert.deepEqual(h.ids(), ["*big idea"]);
		h.addId("thought");
		assert.equal(h.nameValue(), "Big idea", "a second ID does not touch it");
		assert.deepEqual(h.ids(), ["*big idea", "thought"]);
	});

	it("leaves a name the user typed alone", () => {
		const h = openEditor();
		h.name("🎉");
		h.addId("party");
		assert.equal(h.nameValue(), "🎉");
		assert.deepEqual(h.ids(), ["*party"]);
	});

	it("blocks an ID another callout has, and moves it here when asked", async () => {
		const other = definition({ id: "loud", displayName: "Loud", aliases: ["shout"] });
		const h = openEditor({ data: { callouts: [...mine().callouts, other] }, edit: "quiet" });
		h.addId("shout");
		assert.deepEqual(h.ids(), ["*quiet", "hush"]);
		assert.match(h.idMessage()[0], /shout.*Loud/);
		h.button(t("editor.idMoveHere")).fire("click", h.press);
		assert.deepEqual(h.ids(), ["*quiet", "hush", "shout"]);
		assert.match(h.idMessage()[1], /shout.*Loud/, "a note says where it comes from");
		await h.save();
		assert.deepEqual(h.registry.get("quiet")?.aliases, ["hush", "shout"]);
		assert.equal(h.registry.get("loud")?.aliases, undefined);
	});

	it("forgets the move when the ID leaves the field again", async () => {
		const other = definition({ id: "loud", displayName: "Loud", aliases: ["shout"] });
		const h = openEditor({ data: { callouts: [...mine().callouts, other] }, edit: "quiet" });
		h.addId("shout");
		h.button(t("editor.idMoveHere")).fire("click", h.press);
		h.removeId("shout");
		assert.equal(h.canSave(), false);
		assert.equal(h.idMessage()[1], "");
		h.name("Quiet one");
		await h.save();
		assert.deepEqual(h.registry.get("loud")?.aliases, ["shout"]);
	});

	it("does not let a new callout take a built-in's name", () => {
		const h = openEditor();
		h.name("Note");
		assert.equal(h.canSave(), false);
		assert.equal(h.idMessage()[0], t("editor.idBuiltInStock", { id: "note", name: "Note" }));
	});

	it("shows a built-in's name without letting it change, and gives its IDs back", () => {
		const h = openEditor({ edit: "tip" });
		const stock = h.ids();
		h.addId("advice");
		assert.deepEqual(h.ids(), [...stock, "advice"]);
		assert.equal(h.canSave(), true);
		assert.equal(h.revert(t("editor.calloutIds")), true);
		assert.deepEqual(h.ids(), stock);
		assert.equal(h.canSave(), false);
		assert.equal(h.canRevert(t("editor.calloutIds")), false);
	});
});

describe("the icon", () => {
	it("is picked, taken off and brought back", async () => {
		const h = openEditor({ edit: "note" });
		const icon = t("editor.icon");
		assert.equal(h.canRevert(icon), false, "nothing changed yet");
		await h.pickIcon({ type: "lucide", value: "lucide-star" });
		assert.deepEqual(h.draft()?.icon, { type: "lucide", value: "lucide-star" });
		assert.match(h.row(icon).textContent, /lucide-star/);
		assert.equal(h.canRevert(icon), true);

		h.removeIcon();
		assert.equal(h.draft()?.hideIcon, true);
		assert.match(h.row(icon).textContent, new RegExp(t("editor.noIcon")));
		const hidden = () => h.boxes().map((box) => box.hasClass("cs-hidden"));
		assert.deepEqual(hidden(), [true, true, true, true], "nothing to move or size");

		await h.pickIcon(null);
		assert.equal(h.draft()?.hideIcon, true, "closing the picker changes nothing");
		assert.deepEqual(h.answers.asked.at(-1)?.with, { type: "lucide", value: "lucide-star" });

		assert.equal(h.revert(icon), true);
		assert.equal(h.draft()?.hideIcon, undefined);
		assert.deepEqual(hidden(), [false, false, false, true], "all but the picture's own box");
		assert.equal(h.canRevert(icon), false);
		assert.equal(h.canSave(), false);
	});

	it("offers to follow the callout's color for a drawing of the user's own, not for a photo", async () => {
		const image = (id: string, format: string) => ({ id, name: id, format, data: "<svg/>", addedAt: 0 });
		const h = openEditor({
			data: { ...mine(), settings: { userImages: [image("leaf", "svg"), image("photo", "png")] } as never },
			edit: "quiet",
		});
		const { setUserImages } = await import("../src/icons/packs/userImages");
		setUserImages([image("leaf", "svg"), image("photo", "png")] as never);
		const shown = () => {
			const row = h.row(t("iconPicker.customRecolor"));
			return !row.closest(".setting-group")!.hasClass("cs-hidden");
		};
		assert.equal(shown(), false);
		await h.pickIcon({ type: "image", value: "photo" });
		assert.equal(shown(), false);
		await h.pickIcon({ type: "image", value: "leaf" });
		assert.equal(shown(), true);
		h.toggles.at(-1)!.commit(true);
		assert.deepEqual(h.draft()?.icon, { type: "image", value: "leaf", recolor: true });
		await h.save();
		assert.deepEqual(h.registry.get("quiet")?.icon, { type: "image", value: "leaf", recolor: true });
		setUserImages([]);
	});

	it("moves and sizes each kind of callout on its own", async () => {
		const h = openEditor({ data: mine(), edit: "quiet" });
		// Heading, inline, then block; each has size, sideways and up-down.
		assert.equal(h.sliders.length, 9);
		h.sliders[0]!.commit(150);
		h.sliders[7]!.commit(3);
		await settle();
		assert.equal(h.canSave(), true);
		await h.save();
		const saved = h.registry.get("quiet");
		assert.equal(saved?.iconAdjust?.heading?.size, 1.5);
		assert.equal(saved?.iconAdjust?.inline?.size, 1);
		assert.equal(saved?.iconOffsetX, 3);
	});
});

describe("the color", () => {
	const color = t("editor.colors");

	it("shows a palette under the pointer without choosing it", () => {
		const h = openEditor({ edit: "note" });
		const before = drawn(h);
		h.openColors();
		h.colorRow("Red").fire("mouseenter");
		assert.notDeepEqual(drawn(h), before);
		assert.equal(h.canSave(), false);
		h.colorRow("Red").fire("mouseleave");
		assert.deepEqual(drawn(h), before);
	});

	it("takes a palette, and gives a built-in its own color back", () => {
		const h = openEditor({ edit: "note" });
		assert.equal(h.color(), "Blue");
		h.openColors();
		h.colorRow("Red").fire("click");
		assert.equal(h.color(), "Red");
		assert.equal(h.canSave(), true);
		assert.equal(h.revert(color), true);
		assert.equal(h.color(), "Blue");
		assert.equal(h.canSave(), false);
		assert.equal(h.canRevert(color), false);
	});

	it("saves the palette the callout is linked to", async () => {
		const h = openEditor({
			data: { ...mine(), settings: { customPalettes: [moss] } as never },
			edit: "quiet",
		});
		h.openColors();
		h.colorRow("Moss").fire("click");
		await h.save();
		const saved = h.registry.get("quiet");
		assert.equal(saved?.paletteId, "moss-id");
		assert.equal(saved?.bgColorLight, "#e0f0e0");
		assert.equal(saved?.textColorDark, "#ddeedd");
	});

	it("names a new palette and takes it", async () => {
		const h = openEditor({ data: mine(), edit: "quiet" });
		h.answers.palette = PALETTE;
		h.openColors();
		h.colorRow(t("settings.newPalette")).fire("click");
		await settle();
		assert.equal(h.color(), "Moss");
		assert.equal(h.plugin.settings.customPalettes.length, 1);
		assert.equal(h.settingsWrites(), 1);
		await h.save();
		assert.equal(h.registry.get("quiet")?.paletteId, h.plugin.settings.customPalettes[0]!.id);
	});

	describe("when its palette was deleted", () => {
		const orphan = (id: string) =>
			definition({ ...PALETTE, id, displayName: id, colorLight: "#445566", paletteId: "gone" });
		const two = (customPalettes: CustomPalette[] = []) => ({
			callouts: [orphan("one"), orphan("two")],
			settings: { customPalettes } as never,
		});
		const link = t("editor.colorsDescDeletedLink");

		it("says so, and offers to save the color again for every callout that had it", async () => {
			const h = openEditor({ data: two(), edit: "one" });
			assert.equal(h.color(), t("editor.paletteDeleted"));
			assert.equal(h.canSave(), false, "opening changes nothing");
			h.answers.palette = { ...PALETTE, colorLight: "#445566" };
			h.button(link).fire("click", h.press);
			await settle();
			const { colors } = h.answers.asked.at(-1)!.with as { colors: { colorLight: string } };
			assert.equal(colors.colorLight, "#445566", "the window starts from the callout's own colors");
			const id = h.plugin.settings.customPalettes[0]!.id;
			assert.equal(h.color(), "Moss");
			assert.equal(h.row(color).dataset.csDesc, t("editor.colorsDesc"));
			assert.equal(h.registry.getReal("two")?.paletteId, id, "the other callout follows at once");
			assert.equal(h.registry.getReal("one")?.paletteId, "gone", "this one waits for Save");
			await h.save();
			assert.equal(h.registry.getReal("one")?.paletteId, id);
		});

		it("links to a palette that has the colors already", async () => {
			const h = openEditor({ data: two(), edit: "one" });
			h.plugin.settings.customPalettes.push({ ...moss, colorLight: "#445566" });
			h.button(link).fire("click", h.press);
			await settle();
			assert.equal(h.answers.asked.length, 0, "there is nothing to name");
			assert.equal(h.color(), "Moss");
			assert.equal(h.registry.getReal("two")?.paletteId, "moss-id");
		});

		it("takes the palette the window over it offered instead", async () => {
			const h = openEditor({ data: two([moss]), edit: "one" });
			h.answers.palette = { use: "moss-id" };
			h.button(link).fire("click", h.press);
			await settle();
			assert.equal(h.color(), "Moss");
			assert.equal(h.registry.getReal("two")?.paletteId, "moss-id");
			assert.equal(h.registry.getReal("two")?.colorLight, moss.colorLight);
		});

		it("is over once another color is picked", () => {
			const h = openEditor({ data: two(), edit: "one" });
			h.openColors();
			h.colorRow("Green").fire("click");
			assert.equal(h.color(), "Green");
			assert.equal(h.row(color).dataset.csDesc, t("editor.colorsDesc"));
		});
	});
});

describe("saving", () => {
	it("creates the callout, answers with it and closes", async () => {
		const h = openEditor();
		h.name("My idea");
		assert.equal(h.draft()?.id, PREVIEW_PLACEHOLDER_ID, "the draft never stands under a real ID");
		await h.save();
		assert.equal(h.result()?.id, "my idea");
		assert.ok(h.registry.getReal("my idea"));
		assert.equal(h.contentEl.childNodes.length, 0, "closed");
	});

	it("goes back to the editor when the question about the notes is cancelled", async () => {
		const h = openEditor({ data: mine(), edit: "quiet" });
		h.name("Silent");
		h.answers.notes = null;
		await h.save();
		assert.equal(h.result(), undefined);
		assert.equal(h.registry.getReal("silent"), undefined);
		assert.equal(h.canSave(), true, "ready to try again");
	});

	it("keeps a new callout made for a note's own word as a discovered one", async () => {
		const h = openEditor({ options: { seedCalloutId: "idea", createFromToken: true } });
		assert.equal(h.nameValue(), "Idea");
		assert.deepEqual(h.ids(), ["*idea"]);
		await h.save();
		assert.equal(h.registry.getReal("idea")?.source, "fallback");
	});
});
