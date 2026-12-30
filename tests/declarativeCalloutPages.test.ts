/**
 * tests/declarativeCalloutPages.test.ts — the parts of My callout types that
 * are the plugin's own (settings/declarative/calloutPages.ts,
 * sections/CalloutRowRenderer.ts): a row drawn again without a second icon or a
 * second menu, an editor closed without a change drawing nothing again, and
 * what saving being paused leaves usable.
 *
 * The page as Obsidian draws it, its search and Scan are
 * e2e/stories/settingsListsAndSearch.e2e.ts and scanForCallouts.e2e.ts.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { installFakeDom } from "./support/fakeDom";
import { DeclarativeHarness, type RenderedBox } from "./support/declarativeRenderer";
import { PluginSettingTab, Setting, type ButtonLike } from "./support/obsidianStub";
import { CalloutRegistry } from "../src/manager/CalloutRegistry";
import { CALLOUT_PAGES, myCalloutsPage, redrawAfterEditor } from "../src/settings/declarative/calloutPages";
import { PersistentParts } from "../src/settings/declarative/persistentParts";
import { RowRegistry } from "../src/settings/declarative/rowRegistry";
import { toObsidianItems, type TreeContext } from "../src/settings/declarative/types";
import { drawCalloutRow } from "../src/settings/sections/CalloutRowRenderer";
import type { CalloutDefinition } from "../src/types";

installFakeDom();

/** One of the user's callouts. */
function callout(id: string, displayName: string, aliases?: string[]): CalloutDefinition {
	return {
		id,
		displayName,
		aliases,
		icon: { type: "emoji", value: "📌" },
		colorLight: "#336699",
		colorDark: "#88bbee",
		foldable: true,
		defaultFolded: false,
		builtIn: false,
		source: "user",
	};
}

/** A plugin with a real registry holding `callouts`, and a scan the test finishes. */
function fakePlugin(callouts: CalloutDefinition[], paused = false) {
	const registry = new CalloutRegistry();
	registry.load(null);
	for (const def of callouts) registry.add(def);
	let finishScan: (added: number) => void = () => {};
	const plugin = {
		app: {},
		registry,
		get settings() {
			return registry.settings;
		},
		settingsWriter: { isFrozen: paused },
		runVaultScan: () =>
			new Promise<number>((resolve) => {
				finishScan = resolve;
			}),
	};
	return { plugin, registry, finishScan: (added: number) => finishScan(added) };
}

/** A context for the tree, counting the redraws it asks for. */
function treeContext(plugin: object, redraw: () => void): TreeContext {
	return {
		app: {} as never,
		plugin: plugin as never,
		redraw: redraw,
		registerDisposer: () => {},
		rows: new RowRegistry(),
		parts: new PersistentParts(() => {}),
		jumpTo: () => {},
	};
}

/** The main page's row that opens My callout types, drawn by the test renderer. */
function drawMine(plugin: object) {
	let redraws = 0;
	const ctx = treeContext(plugin, () => {
		redraws++;
		tab.update();
	});
	const tab = new PluginSettingTab({}, {});
	tab.getSettingDefinitions = () =>
		toObsidianItems([{ type: "group", id: "callouts", items: [myCalloutsPage(ctx)] }]);
	const harness = new DeclarativeHarness(tab);
	tab.update();
	return { tab, harness, redraws: () => redraws };
}

/** The page's list of callouts (under its own id while it has none). */
function list(harness: DeclarativeHarness): RenderedBox {
	const box = harness.rendered.find(
		(b) => b.def.id === CALLOUT_PAGES.mineList || b.def.id === CALLOUT_PAGES.mineListEmpty,
	);
	assert.ok(box, "no list");
	return box;
}

/** Collect the notices shown while `run` runs. */
async function noticesDuring(run: () => Promise<void> | void): Promise<string[]> {
	const notices: string[] = [];
	(globalThis as { __CS_NOTICES__?: string[] }).__CS_NOTICES__ = notices;
	try {
		await run();
	} finally {
		delete (globalThis as { __CS_NOTICES__?: string[] }).__CS_NOTICES__;
	}
	return notices;
}

const RECITE = callout("recite", "Recite", ["quote2"]);

describe("a callout row drawn twice on the same setting", () => {
	it("opens one menu per right-click, not one per draw", () => {
		const registry = new CalloutRegistry();
		registry.load(null);
		registry.add(RECITE);
		const ctx = { app: {}, plugin: { app: {}, registry, settings: registry.settings } } as never;
		const opened: string[] = [];
		const handlers = {
			onEdit: () => {},
			onOpenBuiltInMenu: () => {},
			onOpenUserMenu: (_: unknown, def: CalloutDefinition) => {
				opened.push(def.id);
			},
		};
		const setting = new Setting(createDiv() as never);
		const undo = drawCalloutRow(ctx, setting as never, RECITE, "user", handlers);
		// What Obsidian does to redraw a row: its cleanup, then `clear()`, then draw.
		undo();
		setting.clear();
		drawCalloutRow(ctx, setting as never, RECITE, "user", handlers);
		const rowEl = setting.settingEl as unknown as {
			fire(type: string, init: object): void;
			querySelectorAll(sel: string): unknown[];
		};
		rowEl.fire("contextmenu", { preventDefault: () => {}, clientX: 0, clientY: 0 });
		assert.deepEqual(opened, ["recite"]);
		assert.equal(rowEl.querySelectorAll(".callout-studio-row-icon").length, 1);
	});

	it("keeps its icon through the cleanup alone, which is all leaving the page runs", () => {
		const registry = new CalloutRegistry();
		registry.load(null);
		registry.add(RECITE);
		const ctx = { app: {}, plugin: { app: {}, registry, settings: registry.settings } } as never;
		const handlers = { onEdit: () => {}, onOpenBuiltInMenu: () => {}, onOpenUserMenu: () => {} };
		const setting = new Setting(createDiv() as never);
		const undo = drawCalloutRow(ctx, setting as never, RECITE, "user", handlers);
		const rowEl = setting.settingEl as unknown as {
			querySelector(sel: string): { textContent: string | null } | null;
		};
		const iconBefore = rowEl.querySelector(".callout-studio-row-icon");
		assert.ok(iconBefore?.textContent, "the icon is drawn");
		// Obsidian's `closePage` runs every row's cleanup and only then slides the
		// page away, so an icon taken off here would vanish from a page still in view.
		undo();
		assert.equal(rowEl.querySelector(".callout-studio-row-icon"), iconBefore, "the icon is still there");
		assert.ok(iconBefore?.textContent, "and still drawn");
		// A redraw (cleanup, `clear()`, draw) repaints that same element.
		setting.clear();
		drawCalloutRow(ctx, setting as never, RECITE, "user", handlers);
		assert.equal(rowEl.querySelector(".callout-studio-row-icon"), iconBefore, "a redraw reuses it");
	});
});

describe("a callout editor closing over the page", () => {
	// A redraw rebuilds every row of the open page: on My callout types that is
	// every callout the user has, hundreds in a large vault, so an editor closed
	// without a change closed slowly over this page and at once over the
	// thirteen built-ins.
	function overThePage() {
		const { plugin, registry } = fakePlugin([callout("alarm", "Alarm")]);
		let redraws = 0;
		const ctx = treeContext(plugin, () => redraws++);
		return { ctx, registry, redraws: () => redraws };
	}

	it("draws nothing again when it closed without a change", async () => {
		const page = overThePage();

		await redrawAfterEditor(page.ctx, () => Promise.resolve(null));

		assert.equal(page.redraws(), 0);
	});

	it("draws again after a save", async () => {
		const page = overThePage();

		await redrawAfterEditor(page.ctx, () => Promise.resolve(callout("alarm", "Alarm!")));

		assert.equal(page.redraws(), 1);
	});

	it("draws again when the registry changed while it was open, though nothing was saved", async () => {
		// A picture added in the icon picker: the tab's signature leaves the
		// pictures out, so only this redraw is sure to show it.
		const page = overThePage();

		await redrawAfterEditor(page.ctx, () => {
			page.registry.setUserImages([]);
			return Promise.resolve(null);
		});

		assert.equal(page.redraws(), 1);
	});
});

describe("while saving is paused", () => {
	it("leaves the rows as they are, dims only ✎, and has ✎, + and Scan say why", async () => {
		const { plugin, registry } = fakePlugin([RECITE], true);
		const { harness } = drawMine(plugin);
		const notices = await noticesDuring(() => {
			harness.openPage([CALLOUT_PAGES.mine]);
			const row = list(harness).children[0]!;
			assert.equal(row.settingEl.hasClass("is-disabled"), false, "the row is not faded");
			const [edit, menu] = row.setting.extraButtons;
			assert.equal((edit!.extraSettingsEl as unknown as HTMLElement).getAttribute("aria-disabled"), "true");
			assert.notEqual(
				(menu!.extraSettingsEl as unknown as HTMLElement).getAttribute("aria-disabled"),
				"true",
				"⋮ still opens",
			);
			edit!.press();
			(list(harness).settingGroup.extraButtons[0] as ButtonLike).press();
			harness
				.rows()
				.find((r) => r.def.id === CALLOUT_PAGES.scanRow)!
				.settingEl.click();
		});
		assert.equal(notices.length, 3);
		assert.equal(registry.getUserDefined().length, 1);
	});
});
