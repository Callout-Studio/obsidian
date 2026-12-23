/**
 * The persisted `edit` menu row is one adaptive action: it edits a definition
 * when the token resolves to one and creates the token's own definition when
 * it only borrows the fallback appearance. The distinction must come from the
 * resolver's `unknown` flag — unknown tokens normally still return `def`.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Editor, Menu } from "obsidian";
import { t } from "../src/i18n";
import type CalloutStudioPlugin from "../src/main";
import { CalloutRegistry } from "../src/manager/CalloutRegistry";
import { CalloutEditor } from "../src/settings/CalloutEditor";
import { addItems, hasItems } from "../src/editor/contextmenu/items";
import type { CalloutInfo, ResolvedCalloutContext } from "../src/editor/contextmenu/resolve";
import type { CalloutDefinition } from "../src/types";
import { asEditor, editor as fakeEditor } from "./support/fakeEditor";

interface RecordedItem {
	title: string;
	icon: string;
	section: string;
	click: (() => void) | null;
}

function recordingMenu(): { menu: Menu; items: RecordedItem[] } {
	const items: RecordedItem[] = [];
	const menu = {
		addItem(configure: (item: unknown) => void) {
			const recorded: RecordedItem = {
				title: "",
				icon: "",
				section: "",
				click: null,
			};
			const item = {
				setTitle(value: string) {
					recorded.title = value;
					return this;
				},
				setIcon(value: string) {
					recorded.icon = value;
					return this;
				},
				setSection(value: string) {
					recorded.section = value;
					return this;
				},
				setWarning() {
					return this;
				},
				onClick(value: () => void) {
					recorded.click = value;
					return this;
				},
			};
			configure(item);
			items.push(recorded);
			return menu;
		},
	};
	return { menu: menu as unknown as Menu, items };
}

function context(id: string): ResolvedCalloutContext {
	return {
		role: "inline",
		id,
		editor: {} as Editor,
		view: null,
		surface: "source",
		targetEl: {} as Element,
	};
}

function harness(id: string, enabled = true) {
	const registry = new CalloutRegistry();
	registry.load(null);
	registry.settings.contextMenu.items.inline = [{ id: "edit", enabled }];
	const plugin = {
		app: {},
		registry,
		settings: registry.settings,
	} as unknown as CalloutStudioPlugin;
	const recorded = recordingMenu();
	addItems(plugin, recorded.menu, context(id));
	return { ...recorded, plugin, registry };
}

function addCustom(registry: CalloutRegistry, id: string, aliases: string[] = []): CalloutDefinition {
	const note = registry.get("note")!;
	const def: CalloutDefinition = {
		...note,
		icon: { ...note.icon },
		id,
		displayName: id,
		aliases,
		builtIn: false,
		source: "user",
	};
	registry.add(def);
	return def;
}

function withRecordedEditors(run: (opened: CalloutEditor[]) => void): void {
	const original = Object.getOwnPropertyDescriptor(CalloutEditor.prototype, "openAndWait")!;
	const opened: CalloutEditor[] = [];
	CalloutEditor.prototype.openAndWait = function () {
		opened.push(this);
		return Promise.resolve(null);
	};
	try {
		run(opened);
	} finally {
		Object.defineProperty(CalloutEditor.prototype, "openAndWait", original);
	}
}

describe("adaptive create/edit context-menu action", () => {
	it("edits the canonical definition for exact, alias, and attribute-form ids", () => {
		for (const clickedId of ["a b", "short", "a-b"]) {
			const h = harness(clickedId);
			const def = addCustom(h.registry, "a b", ["short"]);
			// The item list was built before the custom row was registered above.
			h.items.length = 0;
			addItems(h.plugin, h.menu, context(clickedId));

			assert.equal(h.items.length, 1);
			assert.equal(h.items[0]!.title, t("contextMenu.editCallout"));
			assert.equal(h.items[0]!.icon, "pencil");
			withRecordedEditors((opened) => {
				h.items[0]!.click!();
				assert.equal(opened.length, 1);
				assert.equal((opened[0] as unknown as { existingId: string | null }).existingId, def.id);
			});
		}
	});

	it("offers one create action for an unknown token instead of editing its fallback", () => {
		const h = harness("missing_name-with-dash");
		assert.equal(h.items.length, 1);
		assert.equal(h.items[0]!.title, t("contextMenu.createCallout"));
		assert.equal(h.items[0]!.title, "Create new callout");
		assert.equal(h.items[0]!.icon, "plus");

		withRecordedEditors((opened) => {
			h.items[0]!.click!();
			assert.equal(opened.length, 1);
			const editor = opened[0] as unknown as {
				existingId: string | null;
				form: { calloutId: string };
				createFromToken: boolean;
			};
			assert.equal(editor.existingId, null);
			assert.equal(editor.form.calloutId, "missing_name-with-dash");
			assert.equal(editor.createFromToken, true);
		});
	});

	it("still offers creation when the configured fallback definition is missing", () => {
		const h = harness("not-yet-defined");
		h.registry.settings.fallbackCalloutId = "missing-fallback";
		h.items.length = 0;
		addItems(h.plugin, h.menu, context("not-yet-defined"));
		assert.equal(h.items.length, 1);
		assert.equal(h.items[0]!.title, t("contextMenu.createCallout"));
	});

	it("adds nothing when the single saved action is disabled", () => {
		assert.equal(harness("unknown", false).items.length, 0);
	});
});

/**
 * S10-15: the menu follows Obsidian's own conventions: Delete is red, as every
 * Delete in Obsidian's menus is (`MenuItem.setWarning`). The fold state is not
 * a ✓ list: the callout's current state is simply not offered.
 */
describe("the right-click menu speaks Obsidian's menu conventions", () => {
	/** One menu row as the builders configured it. */
	interface Row {
		title: string;
		checked: boolean;
		warning: boolean;
		click: (() => void) | null;
	}

	/** A menu that records rows, including `setChecked` and `setWarning`. */
	function conventionsMenu(): { menu: Menu; rows: Row[] } {
		const rows: Row[] = [];
		const menu = {
			addItem(configure: (item: unknown) => void) {
				const row: Row = { title: "", checked: false, warning: false, click: null };
				const item = {
					setTitle(value: string) {
						row.title = value;
						return this;
					},
					setIcon() {
						return this;
					},
					setSection() {
						return this;
					},
					setChecked(value: boolean) {
						row.checked = value;
						return this;
					},
					setWarning(value: boolean) {
						row.warning = value;
						return this;
					},
					onClick(value: () => void) {
						row.click = value;
						return this;
					},
				};
				configure(item);
				rows.push(row);
				return menu;
			},
		};
		return { menu: menu as unknown as Menu, rows };
	}

	/** A plugin whose menu for `role` holds only the one item `id`. */
	function pluginWith(role: "regular" | "heading", id: "foldDefaults" | "deleteSection"): CalloutStudioPlugin {
		const registry = new CalloutRegistry();
		registry.load(null);
		registry.settings.contextMenu.items[role] = [{ id, enabled: true }];
		return { app: {}, registry, settings: registry.settings } as unknown as CalloutStudioPlugin;
	}

	it("offers only the two fold states the callout is not in, with no ✓", () => {
		const writes: string[] = [];
		const editor = {
			getLine: () => "> [!note]- Title",
			replaceRange: (text: string) => {
				writes.push(text);
			},
		} as unknown as Editor;
		const { menu, rows } = conventionsMenu();
		addItems(pluginWith("regular", "foldDefaults"), menu, {
			role: "regular",
			id: "note",
			editor,
			view: null,
			surface: "source",
			targetEl: {} as Element,
			callout: { id: "note", headerLine: 0, prefix: "> ", quoteDepth: 1 },
		});
		assert.deepEqual(
			rows.map((row) => row.title),
			[t("contextMenu.setFoldOpen"), t("contextMenu.setFoldNone")],
			"the callout is folded closed now, so closed is not offered",
		);
		assert.deepEqual(
			rows.map((row) => row.checked),
			[false, false],
			"no row carries a ✓",
		);
		rows[0]!.click?.();
		assert.deepEqual(writes, ["> [!note]+ Title"]);
		rows[1]!.click?.();
		assert.deepEqual(writes, ["> [!note]+ Title", "> [!note] Title"]);
	});

	it("leaves out whichever fold state the callout is in, for each of the three", () => {
		const offeredWhen = (header: string): string[] => {
			const editor = { getLine: () => header, replaceRange: () => undefined } as unknown as Editor;
			const { menu, rows } = conventionsMenu();
			addItems(pluginWith("regular", "foldDefaults"), menu, {
				role: "regular",
				id: "note",
				editor,
				view: null,
				surface: "source",
				targetEl: {} as Element,
				callout: { id: "note", headerLine: 0, prefix: "> ", quoteDepth: 1 },
			});
			return rows.map((row) => row.title);
		};
		assert.deepEqual(offeredWhen("> [!note]+ Title"), [
			t("contextMenu.setFoldClosed"),
			t("contextMenu.setFoldNone"),
		]);
		assert.deepEqual(offeredWhen("> [!note] Title"), [
			t("contextMenu.setFoldClosed"),
			t("contextMenu.setFoldOpen"),
		]);
	});

	it("paints Delete section red, and nothing else", () => {
		const { menu, rows } = conventionsMenu();
		addItems(pluginWith("heading", "deleteSection"), menu, {
			role: "heading",
			id: "note",
			editor: {} as Editor,
			view: null,
			surface: "source",
			targetEl: {} as Element,
			headingLine: 0,
			headingLevel: 2,
		});
		assert.deepEqual(
			rows.map((row) => [row.title, row.warning]),
			[[t("contextMenu.deleteSection"), true]],
		);
	});
});

/**
 * Reading view is not an editor, and an item that writes through
 * `context.editor` there wrote to the hidden editor of the editing mode: the
 * file never changed, yet the next menu read the change back. So reading view
 * keeps only the items that leave the note as it is.
 */
describe("the menu in reading view leaves the note alone", () => {
	type Surface = ResolvedCalloutContext["surface"];

	/** The titles the default menu shows, on `surface`, for `role`. */
	function titles(role: "regular" | "heading", surface: Surface): string[] {
		const registry = new CalloutRegistry();
		registry.load(null);
		const plugin = { app: {}, registry, settings: registry.settings } as unknown as CalloutStudioPlugin;
		const base = {
			id: "note",
			editor: asEditor(fakeEditor("> [!note]- Title\n> body")),
			view: null,
			surface,
			targetEl: {} as Element,
		};
		const context: ResolvedCalloutContext =
			role === "regular"
				? { ...base, role, callout: { id: "note", headerLine: 0, prefix: "> ", quoteDepth: 1 } }
				: { ...base, role, headingLine: 0, headingLevel: 2 };
		const recorded = recordingMenu();
		addItems(plugin, recorded.menu, context);
		assert.equal(hasItems(plugin, context), recorded.items.length > 0, "hasItems agrees with addItems");
		return recorded.items.map((item) => item.title);
	}

	it("leaves the fold states out of a block callout's menu, and keeps the rest", () => {
		assert.deepEqual(titles("regular", "reading"), [
			t("contextMenu.copyMarkdown"),
			t("contextMenu.editCallout"),
			t("contextMenu.openSettings"),
		]);
	});

	it("leaves Cut and Delete section out of a heading callout's menu, and keeps Copy section", () => {
		assert.deepEqual(titles("heading", "reading"), [
			t("contextMenu.copySection"),
			t("contextMenu.editCallout"),
			t("contextMenu.openSettings"),
		]);
	});

	it("still offers all of them where the note can be edited", () => {
		for (const surface of ["live-preview", "source"] as const) {
			assert.deepEqual(titles("regular", surface), [
				t("contextMenu.copyMarkdown"),
				t("contextMenu.setFoldOpen"),
				t("contextMenu.setFoldNone"),
				t("contextMenu.editCallout"),
				t("contextMenu.openSettings"),
			]);
			assert.deepEqual(titles("heading", surface), [
				t("contextMenu.cutSection"),
				t("contextMenu.copySection"),
				t("contextMenu.deleteSection"),
				t("contextMenu.editCallout"),
				t("contextMenu.openSettings"),
			]);
		}
	});
});

describe("Copy callout Markdown", () => {
	/** What clicking the item puts on the clipboard, for the callout at `headerLine`. */
	function copied(source: string, headerLine: number): string[] {
		const registry = new CalloutRegistry();
		registry.load(null);
		registry.settings.contextMenu.items.regular = [{ id: "copyMarkdown", enabled: true }];
		const plugin = { app: {}, registry, settings: registry.settings } as unknown as CalloutStudioPlugin;
		const header = source.split("\n")[headerLine] ?? "";
		const prefix = /^(\s*>[\s>]*)/.exec(header)?.[1] ?? "";
		const callout: CalloutInfo = { id: "x", headerLine, prefix, quoteDepth: prefix.split(">").length - 1 };
		const recorded = recordingMenu();
		addItems(plugin, recorded.menu, {
			role: "regular",
			id: "x",
			callout,
			editor: asEditor(fakeEditor(source)),
			view: null,
			surface: "source",
			targetEl: {} as Element,
		});

		const written: string[] = [];
		const saved = Object.getOwnPropertyDescriptor(globalThis, "navigator");
		Object.defineProperty(globalThis, "navigator", {
			configurable: true,
			value: {
				clipboard: {
					writeText: (text: string) => {
						written.push(text);
						return Promise.resolve();
					},
				},
			},
		});
		try {
			recorded.items.find((item) => item.title === t("contextMenu.copyMarkdown"))?.click?.();
		} finally {
			if (saved) Object.defineProperty(globalThis, "navigator", saved);
			else Reflect.deleteProperty(globalThis, "navigator");
		}
		return written;
	}

	const tail = "> [!note] Outer\n> outer body\n>\n> > [!tip] Inner\n> > inner body\n>\n> outer tail\n\nafter";

	it("copies a nested callout without the parent's text after it", () => {
		assert.deepEqual(copied(tail, 3), ["> > [!tip] Inner\n> > inner body"]);
	});

	it("copies a parent whole, nested callouts included, up to the blank line", () => {
		assert.deepEqual(copied(tail, 0), [tail.split("\n\n")[0]]);
	});

	it("stops a nested callout before its same-type sibling", () => {
		const siblings = "> [!note] Outer\n> > [!tip] A\n> > a\n>\n> > [!tip] B\n> > b";
		assert.deepEqual(copied(siblings, 1), ["> > [!tip] A\n> > a"]);
		assert.deepEqual(copied(siblings, 4), ["> > [!tip] B\n> > b"]);
	});
});
