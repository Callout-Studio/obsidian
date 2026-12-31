/** Menus, the questions they lead to, and the two ways into the plugin outside its settings. */
import { Menu, setIcon } from "obsidian";
import { t } from "../../src/i18n/index.ts";
import { addItems } from "../../src/editor/contextmenu/items.ts";
import { FIXED_COMMAND_NAME_KEYS } from "../../src/editor/commands.ts";
import { CALLOUT_PAGES } from "../../src/settings/declarative/calloutPages.ts";
import { buildUserRowMenu } from "../../src/settings/sections/CalloutRowActions.ts";
import { handleCalloutDelete } from "../../src/settings/sections/calloutVaultActions.ts";
import { getCalloutOccurrenceIndex } from "../../src/usage/occurrenceService.ts";
import { mountNote, mountSettings, placeMenu, settingsContext, underText, waitFor } from "./fixture-host.mjs";
import { seedCallouts, syntheticVault } from "./scenes-sidebars.mjs";
import { QUICK_INSERT_ICON_ID } from "../../src/icons/uiIcons.ts";
import { settleMascots } from "./mascotStill.mjs";

/** A callout's ⋮ menu, with the real counts of a small synthetic vault. */
async function rowMenu(plugin) {
	seedCallouts(plugin);
	syntheticVault(plugin);
	await getCalloutOccurrenceIndex(plugin.app).ensureFresh();
	const scene = mountSettings(plugin, {
		path: [CALLOUT_PAGES.mine],
		title: "A callout's three-dot menu",
		description: "The My callout types page with Project note's three-dot menu open: Find callouts with its number of uses, Replace in vault, Convert uses to plain text, Duplicate, Use default fallback style and Delete.",
	});
	const frame = document.querySelector(scene.selector);
	const row = [...frame.querySelectorAll(".setting-item")].find(el => el.querySelector(".setting-item-name")?.textContent.startsWith("Project note"));
	const buttons = row?.querySelectorAll(".clickable-icon");
	if (!buttons?.length) throw new Error("The row menu scene needs the Project note row's buttons");
	const button = buttons[buttons.length - 1];
	// A row's id line is fitted to its width only after the first layout
	// (src/settings/sections/idsLineFit.ts), which makes the rows shorter. Two
	// frames let that happen before the button is measured.
	await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
	const menu = new Menu();
	buildUserRowMenu(menu, settingsContext(plugin), plugin.registry.getReal("project"));
	button.addClass("has-active-menu");
	menu.showAtPosition({ x: 0, y: 0 });
	const bounds = frame.getBoundingClientRect(), anchor = button.getBoundingClientRect();
	const menuEl = placeMenu(frame, 0, anchor.bottom - bounds.top + 2, { fit: false });
	menuEl.style.left = `${anchor.right - bounds.left - menuEl.offsetWidth}px`;
	frame.style.boxSizing = "border-box";
	frame.style.height = `${menuEl.getBoundingClientRect().bottom - bounds.top + 20}px`;
	return scene;
}

async function deleteConfirm(plugin) {
	seedCallouts(plugin);
	syntheticVault(plugin);
	void handleCalloutDelete(settingsContext(plugin), plugin.registry.getReal("project"));
	await waitFor(() => document.querySelector(".modal-container.mod-confirmation .modal"), "the delete question");
	document.querySelector(".modal-container.mod-confirmation .modal").id = "guide-scene";
	settleMascots(700);
	return {
		selector: "#guide-scene", title: "Deleting a callout that notes use",
		description: "The question before deleting Project note, which says how many times and in how many files it is used, and that those notes are not changed. Nothing is deleted.",
	};
}

/**
 * The actions the plugin adds to a right-click on one callout of a rendered
 * note, with Obsidian's menu shell beside it: `top` below the target's edge, or
 * without one just under a block callout's text.
 */
async function noteMenu(plugin, { markdown, target, context, left, top, title, description }) {
	const metadata = await mountNote(plugin, markdown, { title, description });
	const panel = document.querySelector(metadata.selector);
	const targetEl = panel.querySelector(target);
	if (!targetEl) throw new Error(`Context menu scene requires ${target}`);
	const lines = markdown.split("\n");
	const editor = { getLine: line => lines[line] ?? "", lineCount: () => lines.length, getValue: () => markdown };
	const menu = new Menu();
	addItems(plugin, menu, { editor, view: null, surface: "live-preview", targetEl, ...context });
	menu.showAtPosition({ x: 0, y: 0 });
	const bounds = panel.getBoundingClientRect(), rect = targetEl.getBoundingClientRect();
	placeMenu(panel, left, top === undefined ? underText(panel, targetEl) : rect.top - bounds.top + top);
	return metadata;
}

const headingMenu = plugin => noteMenu(plugin, {
	markdown: "## [!tip] Start with a small pilot\n\nKeep the first milestone manageable.",
	target: ".cs-heading-callout",
	context: { id: "tip", role: "heading", headingLine: 0, headingLevel: 2 },
	left: 320, top: 34,
	title: "Right-click a heading callout",
	description: "The actions for a heading callout: Cut section, Copy section, Delete section in red, Edit callout settings and Open Callout Studio settings.",
});

const inlineMenu = plugin => noteMenu(plugin, {
	markdown: "Check the dependencies [!warning]{before Friday} and share the result with the team.",
	target: ".cs-inline-callout",
	context: { id: "warning", role: "inline" },
	left: 250, top: 28,
	title: "Right-click an inline callout",
	description: "The actions for an inline callout: Edit callout settings and Open Callout Studio settings.",
});

const unknownMenu = plugin => noteMenu(plugin, {
	markdown: "> [!research] Open questions\n> Which teams should try the pilot first?",
	target: ".callout",
	context: { id: "research", role: "regular", callout: { id: "research", headerLine: 0, prefix: "> ", quoteDepth: 1 } },
	left: 320,
	title: "Right-click an unknown callout",
	description: "A callout type Callout Studio does not know yet is drawn in the fallback style, and its menu offers Create new callout.",
});

/** Obsidian's command palette, listing the commands under the names the plugin registers. */
function commandPalette() {
	const prompt = document.body.createDiv({ cls: "prompt", attr: { id: "guide-scene" } });
	const input = prompt.createDiv({ cls: "prompt-input-container" }).createEl("input", { cls: "prompt-input", type: "text" });
	input.value = "callout studio";
	const list = prompt.createDiv({ cls: "prompt-results" });
	const ids = ["open-settings", "create-callout", "insert-empty-callout", "callout-wrap", "callout-unwrap", "open-quick-insert", "show-callout-occurrences"];
	for (const [index, id] of ids.entries()) {
		const item = list.createDiv({ cls: `suggestion-item mod-complex${index === 0 ? " is-selected" : ""}` });
		item.createDiv({ cls: "suggestion-content" }).createDiv({ cls: "suggestion-title", text: `Callout Studio: ${t(FIXED_COMMAND_NAME_KEYS[id])}` });
	}
	return {
		selector: "#guide-scene", title: "Callout Studio's commands in the Command Palette",
		description: "Obsidian's command palette filtered to callout studio, listing the built-in commands under the names the plugin registers.",
	};
}

/** The left edge of Obsidian's window, with the Quick insert button in its ribbon. */
function ribbon() {
	// Obsidian hides its ribbon unless the window carries this class.
	document.body.addClass("show-ribbon");
	const frame = document.body.createDiv({ cls: "guide-window guide-ribbon", attr: { id: "guide-scene" } });
	const clip = frame.createDiv({ cls: "guide-window-clip" });
	const ribbonEl = clip.createDiv({ cls: "workspace-ribbon side-dock-ribbon mod-left" }).createDiv({ cls: "side-dock-actions" });
	for (const icon of ["lucide-files", "lucide-git-fork", "lucide-layout-dashboard", "lucide-calendar", null, "lucide-terminal"]) {
		const button = ribbonEl.createDiv({ cls: "clickable-icon side-dock-ribbon-action" });
		if (icon) {
			setIcon(button, icon);
			continue;
		}
		button.addClass("is-active");
		button.setAttribute("aria-label", t("quickInsert.title"));
		setIcon(button, QUICK_INSERT_ICON_ID);
	}
	const note = clip.createDiv({ cls: "guide-window-note" });
	note.createDiv({ cls: "guide-window-note-header" });
	const text = note.createDiv({ cls: "guide-window-text" });
	for (const [index, width] of [180, 430, 460, 300, 440, 410, 450, 240].entries()) {
		const line = text.createDiv({ cls: `guide-window-line${index === 0 ? " is-heading" : ""}${index === 3 ? " is-last" : ""}` });
		line.style.width = `${width}px`;
	}
	// Last in the document, so the exported picture paints it over the note.
	const tooltip = clip.createDiv({ cls: "guide-ribbon-tooltip", text: t("quickInsert.title") });
	const bounds = frame.getBoundingClientRect(), anchor = ribbonEl.querySelector(".is-active").getBoundingClientRect();
	tooltip.style.top = `${anchor.top - bounds.top + (anchor.height - tooltip.offsetHeight) / 2}px`;
	tooltip.style.left = `${anchor.right - bounds.left + 10}px`;
	return {
		selector: "#guide-scene", title: "The Quick insert button in the ribbon",
		description: "The left ribbon of Obsidian's window with Callout Studio's Quick insert button, a paintbrush with a plus, and its tooltip.",
	};
}

export const scenes = {
	"row-menu": rowMenu,
	"delete-confirm": deleteConfirm,
	"context-menu-heading": headingMenu,
	"context-menu-inline": inlineMenu,
	"unknown-menu": unknownMenu,
	"command-palette": commandPalette,
	"quick-insert-ribbon": ribbon,
};
