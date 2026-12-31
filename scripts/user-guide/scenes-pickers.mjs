/** The color, icon and metadata pickers in their open states, mounted by their production UI. */
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { t } from "../../src/i18n/index.ts";
import { CalloutMetadataSuggest } from "../../src/editor/CalloutMetadataSuggest.ts";
import { CalloutEditor } from "../../src/settings/CalloutEditor.ts";
import { PaletteEditorModal } from "../../src/settings/PaletteEditorModal.ts";
import { IconPicker } from "../../src/settings/iconpicker/IconPickerModal.ts";
import { derivePaletteFromColor } from "../../src/utils/colorUtils.ts";
import { openModal, seedExample, trimEmptyGrid, waitFor } from "./fixture-host.mjs";

function seedPalettes(plugin) {
	plugin.settings.customPalettes = [
		["ocean", "Ocean", "#3db8d3"],
		["sunset", "Sunset", "#ff7d63"],
		["comic-red", "Comic Red", "#e05d7c"],
	].map(([id, name, baseColor]) => ({ id, name, baseColor, bgIntensity: 0.18, ...derivePaletteFromColor(baseColor, 0.18) }));
}

async function colorMenu(plugin) {
	seedPalettes(plugin);
	const editor = new CalloutEditor(plugin, undefined, { seedDisplayName: "Project note" });
	const scene = openModal(editor, {
		title: "The color menu in the callout editor",
		description: "The callout editor with its Color list open: a search field, the saved palettes under Custom, then Obsidian's callout colors, each with its color circles.",
	});
	const field = editor.modalEl.querySelector(".cs-palette-combobox .cs-dropdown-field");
	field.click();
	await waitFor(() => field.getAttribute("aria-expanded") === "true", "the open color list");
	return scene;
}

/** The same list walked to its end with the down arrow, onto New palette. */
async function colorMenuNew(plugin) {
	seedPalettes(plugin);
	const editor = new CalloutEditor(plugin, undefined, { seedDisplayName: "Project note" });
	const scene = openModal(editor, {
		title: "New palette at the end of the color menu",
		description: "The callout editor with its Color list open and scrolled to the end: the last color presets, a line, then New palette, highlighted.",
	});
	const field = editor.modalEl.querySelector(".cs-palette-combobox .cs-dropdown-field");
	field.click();
	await waitFor(() => field.getAttribute("aria-expanded") === "true", "the open color list");
	const input = editor.modalEl.querySelector(".cs-palette-combobox .cs-combobox-input");
	const rows = editor.modalEl.querySelectorAll(".cs-palette-combobox .cs-combobox-option");
	for (let i = 0; i < rows.length; i++) input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
	await waitFor(() => rows[rows.length - 1].classList.contains("is-active"), "New palette highlighted");
	return scene;
}

/** A saved callout whose palette no longer exists, as it opens in the editor. */
function deletedColor(plugin) {
	seedPalettes(plugin);
	const def = seedExample(plugin, { id: "project note", displayName: "Project note", colorDark: "#e879c9", colorLight: "#a21caf", paletteId: "orchid" });
	const editor = new CalloutEditor(plugin, plugin.registry.getReal(def.id));
	return openModal(editor, {
		title: "A callout whose saved color was deleted",
		description: "The callout editor shows Deleted color in the Color field, says the saved color was deleted, and offers Restore beside the message.",
	});
}

async function separateColors(plugin) {
	const base = derivePaletteFromColor("#3db8d3", 0.18);
	const modal = new PaletteEditorModal(plugin, {
		seedName: "Ocean",
		// A text color too close to the background, to show the contrast warning.
		seed: { ...base, baseColor: "#3db8d3", bgIntensity: 0.18, textColorDark: "#355a63", textColorLight: "#a9dbe5" },
	});
	const scene = openModal(modal, {
		title: "Set a palette's colors one by one",
		description: "The palette editor with separate Accent, Background and Text colors. A warning marks the text color, which has low contrast against the background.",
	});
	const button = [...modal.modalEl.querySelectorAll(".clickable-icon")]
		.find(el => el.getAttribute("aria-label") === t("palette.colorViewAdvanced"));
	button?.click();
	await waitFor(() => modal.modalEl.textContent.includes(t("editor.contrastWarning")), "the contrast warning");
	return scene;
}

async function openIconPicker(plugin, icon, metadata) {
	const modal = new IconPicker(plugin, icon, { id: "project-note", name: "Project note" });
	const scene = openModal(modal, metadata);
	await waitFor(() => modal.modalEl.querySelector(".icon-picker-grid .icon-picker-cell"), "the icon grid");
	return { modal, scene };
}

async function iconSources(plugin) {
	const { modal, scene } = await openIconPicker(plugin, { type: "lucide", value: "book-open" }, {
		title: "Choose where icons come from",
		description: "The icon picker with its source list open: All sources, then each library that is on this device, with its number of icons.",
	});
	const field = modal.modalEl.querySelector(".icon-picker-source-row .cs-dropdown-field");
	field.click();
	await waitFor(() => field.getAttribute("aria-expanded") === "true", "the open source list");
	return scene;
}

/** Three small colored drawings standing in for files a person added. */
const IMAGES = [
	["img-rocket", "rocket.svg", "#f87171", "M12 2c3 2 5 6 5 10l-2 4H9l-2-4c0-4 2-8 5-10zm0 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM7 13l-3 4v3l4-2zm10 0 3 4v3l-4-2zM10 18h4l-2 4z"],
	["img-leaf", "leaf.svg", "#4ade80", "M20 4C10 4 4 8 4 15c0 1 .2 2 .5 3L3 20l1.5 1 1.7-2.2C7.5 19.6 9 20 10.5 20 17 20 20 13 20 4zM7 17c2-5 5-8 9-9-3 2-6 5-9 9z"],
	["img-flag", "team-flag.svg", "#60a5fa", "M5 2h2v20H5zm3 2h11l-3 4.5 3 4.5H8z"],
];

async function customIcons(plugin) {
	plugin.registry.setUserImages(IMAGES.map(([id, name, fill, path]) => ({
		id, name, format: "svg", width: 24, height: 24, monochrome: false,
		svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="${fill}" d="${path}"/></svg>`,
	})));
	const { modal, scene } = await openIconPicker(plugin, { type: "image", value: "img-rocket" }, {
		title: "Use your own pictures as icons",
		description: "The Custom Icons source of the icon picker, holding three example pictures with one selected.",
	});
	trimEmptyGrid(modal.modalEl);
	return scene;
}

/** A word a made-up theme styles, beside the colors and the user's own words. */
const THEME_WORDS = [{ label: "Guide theme", origin: "theme", words: [{ word: "wide", placement: "anywhere", guards: null }] }];

/**
 * The list after the pipe, for a line typed up to the closing bracket.
 * `highlight` is the kind of row the arrow keys stand on.
 */
function metadataMenu(plugin, text, highlight, metadata) {
	plugin.cssInjector.metadataCatalog.sourcesNow = () => THEME_WORDS;
	const panel = document.body.createDiv({ cls: "guide-autocomplete", attr: { id: "guide-scene" } });
	const view = new EditorView({
		state: EditorState.create({ doc: text, selection: { anchor: text.length - 1 } }),
		parent: panel,
	});
	const editor = { getLine: () => view.state.doc.toString(), lineCount: () => 1, getValue: () => text };
	const suggest = new CalloutMetadataSuggest(plugin);
	const trigger = suggest.onTrigger({ line: 0, ch: text.length - 1 }, editor, null);
	if (!trigger) throw new Error(`No metadata list for ${text}`);
	const context = { ...trigger, editor, file: null };
	suggest.context = context;
	const list = panel.createDiv({ cls: "suggestion-container" }).createDiv({ cls: "suggestion" });
	const items = suggest.getSuggestions(context);
	const selected = items.find(item => item.kind === highlight);
	items.forEach(item => suggest.renderSuggestion(item, list.createDiv({
		cls: `suggestion-item mod-complex${item === selected ? " is-selected" : ""}`,
	})));
	suggest.onSelectedChange(selected);
	return { selector: "#guide-scene", ...metadata };
}

export const scenes = {
	"metadata-menu": (plugin) => {
		plugin.settings.suggestions.metadataWords = ["center"];
		return metadataMenu(plugin, "> [!note|]", "color", {
			title: "The list after the pipe",
			description: "Typing a pipe after a callout's ID opens the metadata list: colors with their color circles, under a Colors heading.",
		});
	},
	"metadata-menu-layout": (plugin) => metadataMenu(plugin, "> [!note|pink ]", "layout", {
		title: "The words for the layout",
		description: "With pink already written, the list opens on a Layout heading with end-icon, hide-icon and hide-title, each with an icon that shows what it does. The line at the bottom explains the first one.",
	}),
	"metadata-menu-replace": (plugin) => metadataMenu(plugin, "> [!note|pink|w]", "color", {
		title: "Picking a second color",
		description: "With pink already written and w typed, the list offers the theme's word wide and the colors that match, and the line at the bottom says which color would be replaced.",
	}),
	"color-menu": colorMenu,
	"color-menu-new": colorMenuNew,
	"palette-deleted": deletedColor,
	"palette-colors": separateColors,
	"icon-sources": iconSources,
	"icon-custom": customIcons,
};
