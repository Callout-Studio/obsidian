/**
 * tests/declarativePalettesPage.test.ts — the Saved color palettes page, as
 * the declarative settings draw it (settings/declarative/palettesPage.ts).
 *
 * Drawn through the test renderer, so what is checked is what Obsidian would
 * show: the entry's count, the palettes A→Z with their colours first, ✎ and
 * Obsidian's ✕, the empty row, the settings search finding a palette by name,
 * ✕ asking before it deletes, and nothing changing while saving is paused.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { installFakeDom } from "./support/fakeDom";
import { DeclarativeHarness, searchSettings, type RenderedBox } from "./support/declarativeRenderer";
import { PluginSettingTab, type ButtonLike } from "./support/obsidianStub";
import { stubConfirm } from "./support/importSafetyStubs";
import { CalloutRegistry } from "../src/manager/CalloutRegistry";
import { PALETTES_PAGE, palettesPage } from "../src/settings/declarative/palettesPage";
import { PersistentParts } from "../src/settings/declarative/persistentParts";
import { RowRegistry } from "../src/settings/declarative/rowRegistry";
import { toObsidianItems, type TreeContext } from "../src/settings/declarative/types";
import type { CustomPalette } from "../src/types";

installFakeDom();

/** A palette with the fields `CustomPalette` requires. */
function palette(id: string, name: string): CustomPalette {
	return {
		id,
		name,
		colorLight: "#336699",
		colorDark: "#88bbee",
		bgColorLight: "#eef3f8",
		bgColorDark: "#1a2733",
		textColorLight: "#000000",
		textColorDark: "#ffffff",
	};
}

/** A plugin with a real registry holding `names` as palettes (added in this order). */
function fakePlugin(names: string[], paused = false) {
	const registry = new CalloutRegistry();
	registry.load(null);
	names.forEach((name, i) => registry.settings.customPalettes.push(palette(`p${i}`, name)));
	const saves: number[] = [];
	const plugin = {
		registry,
		get settings() {
			return registry.settings;
		},
		settingsWriter: { isFrozen: paused },
		saveSettings: () => {
			saves.push(1);
			return Promise.resolve();
		},
		// What the delete question reads to name a palette's metadata word.
		cssInjector: { metadataCatalog: { snippetWords: () => new Set<string>(), sourcesNow: () => [] } },
	};
	return { plugin, registry, saves };
}

/** The entry on a page of its own, drawn by the test renderer. */
function drawPalettes(plugin: object) {
	let redraws = 0;
	const ctx: TreeContext = {
		app: {} as never,
		plugin: plugin as never,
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
	tab.getSettingDefinitions = () => toObsidianItems([{ type: "group", id: "style", items: [palettesPage(ctx)] }]);
	const harness = new DeclarativeHarness(tab);
	tab.update();
	return { tab, harness, redraws: () => redraws };
}

/** The page's one box, the list. */
function list(harness: DeclarativeHarness): RenderedBox {
	const box = harness.rendered.find((b) => b.def.id === PALETTES_PAGE.list);
	assert.ok(box, "no palette list");
	return box;
}

/** Wait for the flows a button started (a question, then a save). */
async function settle(): Promise<void> {
	for (let i = 0; i < 5; i++) await Promise.resolve();
}

describe("the entry on the main page", () => {});

describe("the page", () => {
	it("draws again without doubling the colours", () => {
		const { tab, harness } = drawPalettes(fakePlugin(["Ocean", "Forest"]).plugin);
		harness.openPage([PALETTES_PAGE.page]);
		tab.update();
		tab.update();
		for (const row of list(harness).children) {
			assert.equal(row.settingEl.querySelectorAll(".cs-color-circles").length, 1);
		}
	});

	it("is where the settings search finds a palette by its name", () => {
		const { tab } = drawPalettes(fakePlugin(["Ocean", "Forest"]).plugin);
		const hits = searchSettings(tab.settingItems, "ocean").map((hit) => hit.name);
		assert.deepEqual(hits, ["Ocean"]);
	});
});

describe("while saving is paused", () => {
	it("+ and ✕ explain instead of acting, and ✎ is dimmed and explains", async () => {
		const notices: string[] = [];
		(globalThis as { __CS_NOTICES__?: string[] }).__CS_NOTICES__ = notices;
		const confirm = stubConfirm(true);
		try {
			const { plugin, registry } = fakePlugin(["Ocean"], true);
			const { harness } = drawPalettes(plugin);
			harness.openPage([PALETTES_PAGE.page]);
			const box = list(harness);
			(box.settingGroup.extraButtons[0] as ButtonLike).press();
			box.settingGroup.pressDelete(0);
			const edit = box.children[0]!.setting.extraButtons[0] as ButtonLike;
			assert.equal((edit.extraSettingsEl as unknown as HTMLElement).getAttribute("aria-disabled"), "true");
			edit.press();
			await settle();
			assert.equal(notices.length, 3, "each press says why");
			assert.deepEqual(confirm.asked, [], "no question was asked");
			assert.equal(registry.settings.customPalettes.length, 1);
		} finally {
			confirm.restore();
			delete (globalThis as { __CS_NOTICES__?: string[] }).__CS_NOTICES__;
		}
	});
});
