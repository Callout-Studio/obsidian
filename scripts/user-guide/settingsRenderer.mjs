/**
 * scripts/user-guide/settingsRenderer.mjs — draws a page of the plugin's
 * settings the way Obsidian draws it.
 *
 * Who calls it. settingsPage.mjs, for every scene that shows the settings.
 *
 * The main idea. The plugin only describes its settings, as a tree of
 * definitions (src/settings/declarative/types.ts). The code that draws such a
 * tree is inside Obsidian's app.js, where a script cannot reach it. So this file
 * does the same: the same elements, in the same order and with the same classes,
 * for app.css to paint. A function that follows one in app.js has its minified
 * name in square brackets (Obsidian 1.14.4), so that the two can be compared.
 *
 * What it leaves out. A page is drawn once for a picture. So nothing here
 * searches the rows, deletes or moves one, or opens another page.
 */
import { Setting, SettingGroup, SettingPage, setIcon } from "obsidian";

/** A value of the tree. It may be a function, which gives the value of this moment [g4]. */
const now = (value) => (typeof value === "function" ? value() : value);

/** Whether a definition is a box of rows [r4]. */
const isBox = (def) => def.type === "group" || def.type === "list";

/**
 * Draw the page that `path` leads to, as page ids from the top. `[]` is the main
 * page. `readValue(key)` gives the value that a control shows.
 *
 * Returns the page's element, and its boxes: `{ def, groupEl, rows }`, with a
 * `{ def, setting }` for each row. A page that draws itself has no boxes.
 */
export function drawSettings(tree, path, readValue) {
	if (path.length === 0) {
		const rootEl = createDiv({ cls: "vertical-tab-content" });
		return { rootEl, boxes: drawBoxes(tree, rootEl, readValue) };
	}
	const def = findPage(tree, path);
	const page = def.page?.() ?? new SettingPage();
	page.title = def.name;
	setIcon(page.titlebarEl.createDiv({ cls: "clickable-icon setting-page-back-button" }), "lucide-chevron-left");
	page.titlebarEl.createDiv({ cls: "setting-page-title", text: page.title });
	if (def.page) page.display();
	return { rootEl: page.rootEl, boxes: def.page ? [] : drawBoxes(def.items, page.containerEl, readValue) };
}

/** The definition of the page at `path` [u4]. The row that opens a page is in a box. */
function findPage(items, [id, ...rest]) {
	const page = items.flatMap((box) => box.items ?? []).find((def) => def.type === "page" && def.id === id);
	if (!page) throw new Error(`No settings page ${id}`);
	return rest.length > 0 ? findPage(page.items ?? [], rest) : page;
}

/** Draw a page's boxes into `containerEl` [x4]. */
function drawBoxes(items, containerEl, readValue) {
	return items.map((def) => {
		if (!isBox(def)) throw new Error(`The settings row ${def.id} is in no box, which pictures cannot draw yet`);
		return drawBox(def, containerEl, readValue);
	});
}

/** One box: its heading and buttons, its search field, its rows [T4]. */
function drawBox(def, containerEl, readValue) {
	const items = def.items ?? [];
	const group = new SettingGroup(containerEl);
	if (def.heading) group.setHeading(def.heading);
	if (def.type === "list") group.addClass("mod-list");
	if (def.cls) group.addClass(...def.cls.split(" "));
	for (const extra of def.extraButtons ?? []) group.addExtraButton(extra);
	if (def.search && items.length > 0) group.addSearch((search) => search.setPlaceholder(def.search.placeholder));

	const rows = items.filter(isDrawable).map((row) => ({ def: row, setting: drawRow(row, def, group, readValue) }));
	if (def.type === "list") drawListParts(def, group, rows);

	const box = { def, groupEl: group.groupEl, rows };
	applyState(box);
	return box;
}

/** Whether a row has anything to draw [M4]. */
function isDrawable(def) {
	return Boolean(def.type === "page" ? def.items || def.page : def.name || def.render || def.control || def.action);
}

/** One row [O4]. `box` is the definition of the box it is in. */
function drawRow(def, box, group, readValue) {
	const setting = new Setting(group.listEl);
	if (box.type === "list") setting.setIcon(rowIcon(def));
	setting.setName(def.name ?? "").setDesc(def.desc ?? "");
	if (def.type === "page") {
		const value = now(def.displayValue);
		if (value) setting.addDisplayValue((display) => display.setValue(value));
		return setting.setNavigable(() => {});
	}
	if (def.action) setting.setAction(() => {});
	else if (def.render) def.render(setting, group);
	else if (def.control) drawControl(setting, def.control, readValue);
	if (box.onDelete) setting.addExtraButton((button) => button.setIcon("lucide-x").setTooltip("Delete"));
	if (box.onReorder) {
		setting.addExtraButton((button) => {
			button.setIcon("lucide-menu").setTooltip("Drag to rearrange");
			button.extraSettingsEl.addClass("mod-drag-handle");
		});
	}
	return setting;
}

/** The icon in front of a row in a list [L4]. Only a row that Obsidian draws alone can have one. */
function rowIcon(def) {
	return (!def.type && !def.control && !def.render && def.icon) || null;
}

/** A row's control, with its value. */
function drawControl(setting, control, readValue) {
	if (control.type !== "toggle") throw new Error(`Pictures cannot draw a "${control.type}" control yet`);
	setting.addToggle((toggle) => toggle.setValue(Boolean(readValue(control.key))));
}

/** What a list has besides its rows: a + in the heading, and a line when it is empty [I4]. */
function drawListParts(def, group, rows) {
	group.groupEl.toggleClass("mod-no-icon", !rows.some((row) => rowIcon(row.def)));
	if (def.addItem) group.addExtraButton((button) => button.setIcon("lucide-plus").setTooltip(def.addItem.name));
	if (rows.length === 0 && def.emptyState) new Setting(group.listEl).setName(def.emptyState).setClass("mod-empty-state");
}

/** Hide what is not `visible`, and switch off what is `disabled` [w4, k4]. */
function applyState({ def, groupEl, rows }) {
	const isVisible = (part) => now(part.visible) ?? true;
	for (const row of rows) {
		row.setting.settingEl.toggle(isVisible(row.def));
		const disabled = now(row.def.disabled ?? row.def.control?.disabled);
		if (disabled !== undefined) row.setting.setDisabled(disabled);
	}
	// A group hides when all of its rows are hidden. A list stays.
	const hasContent = def.type === "list" || rows.length === 0 || rows.some((row) => isVisible(row.def));
	groupEl.toggle(isVisible(def) && hasContent);
}
