/**
 * The `⋯` menu on a callout row, as it is drawn: four groups, top to bottom.
 *
 *   Find callouts
 *   ──────────
 *   Replace in vault… · Convert uses to plain text
 *   ──────────
 *   Duplicate · Reset to default · Use default fallback style
 *   ──────────
 *   Delete (red)
 *
 * Obsidian draws a divider between two sections and none for a section that
 * has no items, so what these suites check is the section each item carries
 * and the order the builders add them in: Obsidian orders sections by their
 * first item, and an item with no section would sink below all of them.
 *
 * A count that proves the callout unused greys out what cannot help: Find
 * callouts, and Replace / Convert when the count lands after the menu opened.
 * *Use default fallback style* asks nothing, so its notice carries Undo.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { setImmediate } from "node:timers/promises";
import type { App, Menu as ObsidianMenu } from "obsidian";
import { CalloutRegistry } from "../src/manager/CalloutRegistry";
import { buildUserRowMenu } from "../src/settings/sections/CalloutRowActions";
import { buildThemeRowMenu } from "../src/settings/sections/themeRowActions";
import { applyDefaultFallbackStyle } from "../src/settings/sections/fallbackStyleAction";
import { ROW_MENU_SECTION } from "../src/settings/sections/rowMenuSections";
import type { SettingsContext } from "../src/settings/sections/types";
import { getCalloutOccurrenceIndex } from "../src/usage/occurrenceService";
import type { CalloutDefinition } from "../src/types";
import { t } from "../src/i18n";
import { Menu, Notice, type MenuItemRecord } from "./support/obsidianStub";
import { definition } from "./support/discoveryHarness";
import { savingWriter } from "./support/importSafetyStubs";
import { fakeDom } from "./support/fakeDom";
import { noticeButton } from "./support/noticeButton";

fakeDom.light();

const SECTION_ORDER: readonly string[] = Object.values(ROW_MENU_SECTION);

function vault(notes: Record<string, string>) {
	const contents = new Map(Object.entries(notes));
	const files = [...contents.keys()].map((path) => ({ path, stat: { mtime: 1, size: 1 } }));
	const app = {
		workspace: { getLeavesOfType: () => [] },
		vault: {
			getMarkdownFiles: () => files,
			getAbstractFileByPath: (path: string) => files.find((file) => file.path === path) ?? null,
			cachedRead: (file: { path: string }) => Promise.resolve(contents.get(file.path)!),
		},
	} as unknown as App;
	const registry = new CalloutRegistry();
	registry.load(null);
	registry.add(definition({ id: "owned", displayName: "Owned" }));
	const writer = savingWriter();
	const ctx = {
		app,
		redraw: () => {},
		registerDisposer: () => {},
		plugin: {
			app,
			registry,
			settings: registry.settings,
			settingsWriter: writer,
			saveSettings: () => Promise.resolve(),
			refreshCallouts: () => {},
		},
	} as unknown as SettingsContext;
	const index = getCalloutOccurrenceIndex(app);
	return {
		app,
		registry,
		ctx,
		index,
		writer,
		/** Rewrite a note the way Obsidian reports it: new mtime, invalidated path. */
		write(path: string, text: string) {
			contents.set(path, text);
			files.find((file) => file.path === path)!.stat.mtime++;
			index.invalidate(path);
		},
	};
}

type Build = (menu: ObsidianMenu, ctx: SettingsContext, def: CalloutDefinition) => void;

function open(h: ReturnType<typeof vault>, build: Build, id: string): Menu {
	const menu = new Menu();
	build(menu as unknown as ObsidianMenu, h.ctx, h.registry.get(id)!);
	return menu;
}

function label(item: MenuItemRecord): string {
	const title = typeof item.title === "string" ? item.title : (item.title.textContent ?? "");
	return title + (item.disabled ? " [grey]" : "") + (item.warning ? " [red]" : "");
}

/** The groups Obsidian draws, checking the builder added them in drawing order. */
function groups(menu: Menu): string[][] {
	const drawn: Array<{ section: string; labels: string[] }> = [];
	for (const item of menu.items) {
		const section = item.section;
		assert.ok(section, `"${label(item)}" has no section, so Obsidian would sink it below every group`);
		const last = drawn.at(-1);
		if (last?.section === section) {
			last.labels.push(label(item));
			continue;
		}
		assert.ok(!drawn.some((group) => group.section === section), `${section} is split in two`);
		if (last) {
			assert.ok(
				SECTION_ORDER.indexOf(section) > SECTION_ORDER.indexOf(last.section),
				`${section} is added after ${last.section}, so Obsidian would draw it there`,
			);
		}
		drawn.push({ section, labels: [label(item)] });
	}
	return drawn.map((group) => group.labels);
}

const find = (count: number): string => `${t("usage.menu")} ${count}`;
const REPLACE = t("settings.replaceAction");
const CONVERT = t("settings.convertUsesAction");
const DUPLICATE = t("settings.duplicateAction");

describe("the row menu's four groups", () => {
	it("draws a theme row as find ‖ notes, plus Duplicate only for a saved definition", async () => {
		const h = vault({ "a.md": "> [!recite] Hi\n\n> [!owned] Hi" });
		h.registry.add(definition({ id: "recite", displayName: "Recite", source: "theme" }));
		await h.index.ensureFresh();
		assert.deepEqual(groups(open(h, buildThemeRowMenu, "recite")), [[find(1)], [REPLACE, CONVERT]]);
		assert.deepEqual(groups(open(h, buildThemeRowMenu, "owned")), [[find(1)], [REPLACE, CONVERT], [DUPLICATE]]);
		h.index.dispose();
	});
});

describe("a count that lands after the menu opened", () => {
	it("greys out Find, Replace and Convert once it proves the callout unused, and lights them on a use", async () => {
		const h = vault({ "a.md": "plain text" });
		const menu = open(h, buildUserRowMenu, "owned");
		const titles = (): string[] => menu.items.map(label);
		assert.deepEqual(
			titles().slice(0, 3),
			[t("usage.menu"), REPLACE, CONVERT],
			"an unknown count offers both rewrites",
		);
		await h.index.ensureFresh();
		assert.deepEqual(titles().slice(0, 3), [`${find(0)} [grey]`, `${REPLACE} [grey]`, `${CONVERT} [grey]`]);
		assert.equal(titles()[3], DUPLICATE, "only the items that need a use are greyed");
		h.write("a.md", "> [!owned] Now used");
		await h.index.ensureFresh();
		assert.deepEqual(titles().slice(0, 3), [find(1), REPLACE, CONVERT]);
		h.index.dispose();
	});

	it("never takes a partial scan for unused", async () => {
		const h = vault({ "a.md": "plain text" });
		(h.app.vault as unknown as { cachedRead: () => Promise<string> }).cachedRead = () =>
			Promise.reject(new Error("EIO"));
		const menu = open(h, buildUserRowMenu, "owned");
		const warn = console.warn;
		console.warn = () => {};
		try {
			await h.index.ensureFresh();
		} finally {
			console.warn = warn;
		}
		assert.equal(h.index.status, "partial");
		assert.deepEqual(
			menu.items.slice(0, 3).map((item) => item.disabled),
			[false, false, false],
		);
		h.index.dispose();
	});

	it("stops following the count once the menu is hidden", async () => {
		const h = vault({ "a.md": "plain text" });
		const menu = open(h, buildUserRowMenu, "owned");
		menu.hide();
		await h.index.ensureFresh();
		assert.deepEqual(
			menu.items.slice(0, 3).map((item) => item.disabled),
			[false, false, false],
		);
		h.index.dispose();
	});
});

/** Press the Undo button in the most recent notice. */
async function undo(): Promise<void> {
	noticeButton(Notice.last).fire("click", { type: "click", preventDefault: () => {} });
	for (let i = 0; i < 5; i++) await setImmediate();
}

describe("Use default fallback style", () => {
	/** A fallback that brings fields the callout never had. */
	function withRichFallback() {
		const h = vault({});
		h.registry.add(
			definition({
				id: "base",
				displayName: "Base",
				icon: { type: "lucide", value: "lucide-info" },
				colorLight: "#aa0000",
				colorDark: "#ff4444",
				bgColorLight: "#ffeeee",
				bgColorDark: "#330000",
				bgGradient: { angleDeg: 90, toColorLight: "#ffffff", toColorDark: "#000000" },
				textColorLight: "#111111",
				textColorDark: "#eeeeee",
			}),
		);
		h.registry.settings.fallbackCalloutId = "base";
		h.registry.update("owned", { customized: true });
		return h;
	}

	it("leaves a row edited since alone", async () => {
		const h = withRichFallback();
		await applyDefaultFallbackStyle(h.ctx, h.registry.get("owned")!);
		h.registry.update("owned", { colorLight: "#00aa00", customized: true });
		await undo();
		assert.equal(h.registry.get("owned")!.colorLight, "#00aa00");
		h.index.dispose();
	});

	it("refuses Undo while saving is paused", async () => {
		const h = withRichFallback();
		await applyDefaultFallbackStyle(h.ctx, h.registry.get("owned")!);
		h.writer.isFrozen = true;
		await undo();
		assert.equal(h.registry.get("owned")!.source, "fallback");
		h.index.dispose();
	});
});
