/** The autocomplete and fallback controls of the first chapters, rendered by production code. */
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { CalloutAutoComplete } from "../../src/editor/AutoComplete.ts";
import { CALLOUT_PAGES } from "../../src/settings/declarative/calloutPages.ts";
import { GENERAL_ROWS } from "../../src/settings/declarative/generalRows.ts";
import { mountNote, mountSettings, seedExample } from "./fixture-host.mjs";
import { rowById } from "./settingsPage.mjs";

function autocomplete(plugin) {
	const text = "# Research notes\n\n> [!note";
	const panel = document.body.createDiv({ cls: "guide-autocomplete", attr: { id: "guide-scene" } });
	const view = new EditorView({
		state: EditorState.create({ doc: text, selection: { anchor: text.length } }),
		parent: panel,
	});
	const editor = {
		getLine: line => view.state.doc.line(line + 1).text,
		lineCount: () => view.state.doc.lines,
	};
	const suggest = new CalloutAutoComplete(plugin);
	const trigger = suggest.onTrigger({ line: 2, ch: editor.getLine(2).length }, editor, null);
	if (!trigger) throw new Error("The production autocomplete did not recognize the Note token");
	const context = { ...trigger, editor, file: null };
	suggest.context = context;
	const list = panel.createDiv({ cls: "suggestion-container" }).createDiv({ cls: "suggestion" });
	const choices = suggest.getSuggestions(context);
	if (!choices.some(choice => choice.id === "note")) throw new Error("The production suggestion list needs Note");
	choices.forEach((choice, index) => suggest.renderSuggestion(choice, list.createDiv({
		cls: `suggestion-item${index === 0 ? " is-selected" : ""}`,
	})));
	return {
		selector: "#guide-scene", title: "Pick Note from autocomplete",
		description: "A real CodeMirror editor contains the typed block-callout token. CalloutAutoComplete recognizes it, filters the committed registry, and renders the actual Note suggestion with its icon and ID. The documentation host positions Obsidian's suggestion shell below the line.",
	};
}

/** The `[!` list for a block token on the third line of `text`, drawn by the production suggest. */
function openTokenList(plugin, text) {
	const panel = document.body.createDiv({ cls: "guide-autocomplete", attr: { id: "guide-scene" } });
	const view = new EditorView({
		state: EditorState.create({ doc: text, selection: { anchor: text.length } }),
		parent: panel,
	});
	const editor = {
		getLine: line => view.state.doc.line(line + 1).text,
		lineCount: () => view.state.doc.lines,
	};
	const suggest = new CalloutAutoComplete(plugin);
	const trigger = suggest.onTrigger({ line: 2, ch: editor.getLine(2).length }, editor, null);
	if (!trigger) throw new Error(`The production autocomplete did not open on ${text}`);
	const context = { ...trigger, editor, file: null };
	suggest.context = context;
	const list = panel.createDiv({ cls: "suggestion-container" }).createDiv({ cls: "suggestion" });
	return { suggest, list, choices: suggest.getSuggestions(context) };
}

/** A word typed after `[!`: the matches stay, and the last row now creates that word. */
function autocompleteTyped(plugin) {
	seedExample(plugin, { id: "project note", displayName: "Project note" });
	const { suggest, list, choices } = openTokenList(plugin, "# Research notes\n\n> [!project");
	const last = choices[choices.length - 1];
	if (!choices.some(choice => choice.id === "project note")) throw new Error("The typed word must still find Project note");
	if (!last?.__createNew || last.query !== "project") throw new Error('The production list must end with Create "project"');
	// Obsidian highlights the first row as you type.
	choices.forEach((choice, index) => suggest.renderSuggestion(choice, list.createDiv({
		cls: `suggestion-item${index === 0 ? " is-selected" : ""}`,
	})));
	return {
		selector: "#guide-scene", title: "Create a callout from a typed word",
		description: "A real CodeMirror editor holds a block-callout token with project typed. CalloutAutoComplete still lists the saved Project note callout, and its last row now reads Create project instead of New callout.",
	};
}

/** `> [!` with nothing typed yet, after ↑ from the top: the list ends with New callout. */
async function autocompleteNewCallout(plugin) {
	const { suggest, list, choices } = openTokenList(plugin, "# Research notes\n\n> [!");
	const last = choices.length - 1;
	if (!choices[last]?.__createNew || choices[last].query !== "") throw new Error("The production list must end with New callout");
	choices.forEach((choice, index) => suggest.renderSuggestion(choice, list.createDiv({
		cls: `suggestion-item${index === last ? " is-selected" : ""}`,
	})));
	await document.fonts.ready;
	// Half a row lower than Obsidian's cap, so the top row shows cut in half:
	// the list reads as running on above what is shown.
	const container = list.parentElement;
	const rowHeight = list.querySelector(".suggestion-item").getBoundingClientRect().height;
	container.style.maxHeight = `${container.getBoundingClientRect().height - rowHeight / 2}px`;
	// Where ↑ from the first row leaves Obsidian's list: scrolled to its end.
	list.scrollTop = list.scrollHeight;
	return {
		selector: "#guide-scene", title: "New callout at the end of autocomplete",
		description: "A real CodeMirror editor holds an empty block-callout token. CalloutAutoComplete lists every callout and ends with New callout, shown scrolled to the end and selected, as the up arrow leaves it.",
	};
}

function discovery(plugin) {
	const note = plugin.registry.getReal("note");
	for (const [id, displayName] of [["research", "Research"], ["meeting", "Meeting"]]) {
		plugin.registry.add({ ...note, id, displayName, aliases: [], builtIn: false, source: "fallback" });
	}
	plugin.cssInjector.inject(false);
	return mountSettings(plugin, {
		path: [CALLOUT_PAGES.mine],
		title: "Callout types saved through discovery",
		description: "The My callout types page lists two synthetic scan-result definitions registered with source fallback. Production row rendering gives both the Default fallback label and Note's inherited appearance, above the actual Scan for callouts row. No vault scan or file write is performed.",
	});
}

async function fallbackPicker(plugin) {
	seedExample(plugin, { id: "project note", displayName: "Project note" });
	plugin.settings.fallbackCalloutId = "project note";
	let fallbackRow = null;
	const metadata = mountSettings(plugin, {
		height: 650,
		title: "Choose a default fallback callout",
		description: "The settings' Default fallback callout row shows Project note as the synthetic saved fallback and its real Reset to default arrow. Its actual CalloutCombobox is opened to registered types, with production names, IDs, icons, and colors in dark mode. Nothing is selected or saved by the scene.",
		after(page) {
			fallbackRow = rowById(page, GENERAL_ROWS.fallback);
			fallbackRow.querySelector(".cs-combobox .cs-dropdown-field").click();
		},
	});
	await document.fonts.ready;
	await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
	const frame = document.querySelector(metadata.selector);
	const bounds = frame.getBoundingClientRect();
	const popup = frame.querySelector(".cs-combobox-menu").getBoundingClientRect();
	// Crop just under the open list, leaving the same space below it as the
	// page leaves above the fallback row's box.
	const box = fallbackRow.closest(".setting-group").getBoundingClientRect();
	frame.style.height = `${popup.bottom - bounds.top + box.top - bounds.top}px`;
	return metadata;
}

/** Each of the three layout words, on each of the three formats. */
const layoutWords = plugin => mountNote(plugin, [
	"> [!tip|hide-title] Before the exam\n> `hide-title`: the icon stands beside the text.",
	"> [!tip|hide-icon] Before the exam\n> `hide-icon`: the title is alone.",
	"> [!tip|end-icon] Before the exam\n> `end-icon`: the icon is at the far end.",
	"## [!note|end-icon] Chapter summary",
	"The backup is [!success|hide-title], the report is [!success|hide-icon] and the slides are [!success|end-icon].",
].join("\n\n"), {
	title: "The three layout words",
	description: "A block callout with hide-title, one with hide-icon and one with end-icon. Under them a heading callout with its icon at the far end, and a line with three inline callouts: only an icon, only a name, and a name with its icon after it.",
});

export const scenes = {
	"metadata-layout": layoutWords,
	"formats-autocomplete": autocomplete,
	"autocomplete-new-callout": autocompleteNewCallout,
	"autocomplete-typed": autocompleteTyped,
	"fallback-discovery": discovery,
	"fallback-picker": fallbackPicker,
};
