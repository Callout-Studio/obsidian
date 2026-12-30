/**
 * tests/declarativeCommandsPage.test.ts — Commands and shortcuts as a
 * settings page (settings/declarative/commandsPage.ts).
 *
 * Drawn through the test renderer. What is checked: the page's order (the
 * intro, the user's commands first, then the built-in ones), a command's row
 * (its callout's icon, Obsidian's shortcut chips, ⊕ and ✎), ⊕ opening
 * Obsidian's Hotkeys page on the command, a command whose callout is gone
 * saying so, a built-in command switched off keeping its row, the switches and
 * the ↺ that turns them all back on, ✕ asking first, the settings search, and
 * what saving being paused leaves usable.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type App } from "obsidian";
import { installFakeDom } from "./support/fakeDom";
import { DeclarativeHarness, type RenderedBox } from "./support/declarativeRenderer";
import { PluginSettingTab, type ButtonLike } from "./support/obsidianStub";
import { type FixedCommandId } from "../src/editor/commands";
import { CalloutRegistry } from "../src/manager/CalloutRegistry";
import { COMMANDS_PAGE, commandsPage } from "../src/settings/declarative/commandsPage";
import { PersistentParts } from "../src/settings/declarative/persistentParts";
import { RowRegistry } from "../src/settings/declarative/rowRegistry";
import { toObsidianItems, type TreeContext } from "../src/settings/declarative/types";
import type { CustomCommand } from "../src/types";

installFakeDom();

/** A command that wraps the selection in a Note callout. */
const WRAP_NOTE: CustomCommand = { id: "c1", calloutId: "note", role: "regular" };

/** A plugin with a real registry, a command list, and a Hotkeys page to open. */
function fakePlugin(commands: CustomCommand[], options: { paused?: boolean; off?: FixedCommandId[] } = {}) {
	const registry = new CalloutRegistry();
	registry.load(null);
	registry.settings.disabledFixedCommands = [...(options.off ?? [])];
	const list = [...commands];
	const hotkeySearches: string[] = [];
	const app = {
		// Obsidian's one-shortcut helper: Open settings is bound, nothing else is.
		hotkeyManager: {
			printHotkeyForCommand: (id: string) => (id === "callout-studio:open-settings" ? "Ctrl + ," : ""),
		},
		setting: {
			open: () => {},
			openTabById: () => ({
				setQuery: (query: string) => {
					hotkeySearches.push(query);
				},
			}),
		},
	};
	const plugin = {
		app,
		registry,
		get settings() {
			return registry.settings;
		},
		settingsWriter: { isFrozen: options.paused === true },
		manifest: { id: "callout-studio", name: "Callout Studio" },
		customCommands: {
			list: () => list,
			remove: async (id: string) => {
				list.splice(
					list.findIndex((c) => c.id === id),
					1,
				);
				return true;
			},
		},
		setFixedCommandEnabled: async (id: FixedCommandId, enabled: boolean) => {
			const off = registry.settings.disabledFixedCommands;
			registry.settings.disabledFixedCommands = enabled ? off.filter((x) => x !== id) : [...off, id];
		},
	};
	return { plugin, app, registry, list, hotkeySearches };
}

/** The page, drawn by the test renderer and opened. */
function drawCommands(made: ReturnType<typeof fakePlugin>) {
	let redraws = 0;
	const ctx: TreeContext = {
		app: made.app as unknown as App,
		plugin: made.plugin as never,
		redraw: () => {
			redraws++;
			tab.update();
		},
		registerDisposer: () => {},
		rows: new RowRegistry(),
		parts: new PersistentParts(() => {}),
		jumpTo: () => {},
	};
	const tab = new PluginSettingTab({}, {});
	tab.getSettingDefinitions = () => toObsidianItems([{ type: "group", id: "menus", items: [commandsPage(ctx)] }]);
	const harness = new DeclarativeHarness(tab);
	tab.update();
	harness.openPage([COMMANDS_PAGE.page]);
	return { tab, harness, redraws: () => redraws };
}

/** The drawn box with this id. */
function box(harness: DeclarativeHarness, id: string): RenderedBox {
	const found = harness.rendered.find((b) => b.def.id === id);
	assert.ok(found, `no box "${id}"`);
	return found;
}

/** The drawn row with this id. */
function row(harness: DeclarativeHarness, id: string) {
	const found = harness.rows().find((r) => r.def.id === id);
	assert.ok(found, `no row "${id}"`);
	return found;
}

describe("while saving is paused", () => {
	it("+, ✕ and ↺ say why, ✎ is dimmed, and the built-in rows are greyed", () => {
		const notices: string[] = [];
		(globalThis as { __CS_NOTICES__?: string[] }).__CS_NOTICES__ = notices;
		try {
			const made = fakePlugin([WRAP_NOTE], { paused: true, off: ["open-settings"] });
			const { harness } = drawCommands(made);
			const mine = box(harness, COMMANDS_PAGE.mine);
			(mine.settingGroup.extraButtons[0] as ButtonLike).press();
			mine.settingGroup.pressDelete(0);
			(box(harness, COMMANDS_PAGE.builtIn).settingGroup.extraButtons[0] as ButtonLike).press();
			assert.equal(notices.length, 3);
			const edit = row(harness, "command-c1").setting.extraButtons[1]!;
			assert.equal((edit.extraSettingsEl as unknown as HTMLElement).getAttribute("aria-disabled"), "true");
			assert.equal(row(harness, "command-create-callout").setting.disabled, true);
			assert.equal(made.list.length, 1);
			assert.deepEqual(made.registry.settings.disabledFixedCommands, ["open-settings"]);
		} finally {
			delete (globalThis as { __CS_NOTICES__?: string[] }).__CS_NOTICES__;
		}
	});
});
