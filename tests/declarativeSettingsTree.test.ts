/**
 * tests/declarativeSettingsTree.test.ts — the whole settings tab as the tree
 * Obsidian draws (SettingsTab.ts's `getSettingDefinitions()`,
 * declarative/declarativeSettings.ts, declarative/settingsTree.ts).
 *
 * Drawn through the test renderer with the real tab and a fake plugin around a
 * real registry. What is checked: the main page's boxes in order, and no two
 * boxes or rows sharing a key on any page; the visit (one version in the
 * history) starting once per opening of the tab and ending when it is left;
 * what the settings search finds, and that it leaves the built-in callouts
 * out; a change in the registry drawing the page again on the next frame; the
 * looks each visit takes (the pack folder, and whether the vault is published,
 * which a phone does not take); and everything stopping when the plugin
 * unloads. And, as every Obsidian the harness can be, that what a visit
 * watches reaches the sub-pages: the mascot of an empty list, and Escape.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { App } from "obsidian";
import { setDevice, type Device } from "./support/device";
import { installFakeDom, type FakeElement, type FakeWindow } from "./support/fakeDom";
import { DeclarativeHarness, searchSettings, type LooseDef } from "./support/declarativeRenderer";
import { describeInEachObsidian } from "./support/eachObsidian";
import { TestKeymap, TestScope } from "./support/fakeKeymap";
import { Notice, type ButtonLike } from "./support/obsidianStub";
import { t } from "../src/i18n";
import { CalloutRegistry } from "../src/manager/CalloutRegistry";
import { SettingsSaveStatus } from "../src/manager/settingsSaveStatus";
import { CalloutStudioSettingsTab } from "../src/settings/SettingsTab";
import type { SettingsTabPlugin } from "../src/settings/sections/types";
import { libraryFiles } from "../src/icons/iconLibraries";
import { ICON_SOURCE_IDS } from "../src/icons/registry";
import type { CalloutDefinition, IconPackId } from "../src/types";
import { captureMenuEscape } from "../src/ui/menuEscape";

const dom = installFakeDom();

// The language row watches its layout, which the fake DOM cannot; the style
// pages' preview draws its static fallback, and says so once.
const saved = {
	style: Object.getOwnPropertyDescriptor(globalThis, "getComputedStyle"),
	observer: Object.getOwnPropertyDescriptor(globalThis, "ResizeObserver"),
	warn: console.warn,
};
before(() => {
	Object.defineProperty(globalThis, "getComputedStyle", {
		configurable: true,
		value: () => ({ flexDirection: "row" }),
	});
	Object.defineProperty(globalThis, "ResizeObserver", {
		configurable: true,
		value: class {
			observe(): void {}
			disconnect(): void {}
		},
	});
	console.warn = (...args: unknown[]) => {
		if (String(args[0]).includes("embedded live preview unavailable")) return;
		saved.warn(...args);
	};
});
after(() => {
	for (const [key, descriptor] of [
		["getComputedStyle", saved.style],
		["ResizeObserver", saved.observer],
	] as const) {
		if (descriptor) Object.defineProperty(globalThis, key, descriptor);
		else Reflect.deleteProperty(globalThis, key);
	}
	console.warn = saved.warn;
});

/** One of the user's callouts. */
const RECITE: CalloutDefinition = {
	id: "recite",
	displayName: "Recite",
	icon: { type: "emoji", value: "📌" },
	colorLight: "#336699",
	colorDark: "#88bbee",
	foldable: true,
	defaultFolded: false,
	builtIn: false,
	source: "user",
};

/** A plugin with what the whole tree reads, around a real registry. */
function fakePlugin() {
	const registry = new CalloutRegistry();
	registry.load(null);
	registry.add(RECITE);
	const visits = { opened: 0, ended: 0 };
	const unloads: (() => void)[] = [];
	const app = { workspace: { on: () => ({}), offref: () => {} }, customCss: { theme: "" } };
	// The pack files on this device; the folder already looked at, with none.
	const packListeners = new Set<() => void>();
	const packs = {
		files: new Set<IconPackId>(),
		looks: 0,
		state: (id: IconPackId) => (packs.files.has(id) ? "ready" : "unavailable"),
		isOnDevice: (id: IconPackId): boolean | undefined => packs.files.has(id),
		lookOnDisk: () => {
			packs.looks++;
			return Promise.resolve();
		},
		onChange: (cb: () => void) => {
			packListeners.add(cb);
			return () => {
				packListeners.delete(cb);
			};
		},
		notify: () => packListeners.forEach((cb) => cb()),
	};
	const plugin = {
		app,
		registry,
		get settings() {
			return registry.settings;
		},
		settingsWriter: {
			isFrozen: false,
			status: new SettingsSaveStatus(),
			openVisit: () => {
				visits.opened++;
				return () => {
					visits.ended++;
				};
			},
		},
		locales: { isReady: () => true, state: () => "ready", onChange: () => () => {} },
		customCommands: { list: () => [] },
		manifest: { id: "callout-studio", name: "Callout Studio", version: "2.18.0" },
		recovery: {},
		onIconCacheChange: () => () => {},
		icons: { packs },
		cssInjector: {
			inject: () => {},
			metadataCatalog: { snippetWords: () => new Set<string>(), sourcesNow: () => [] },
		},
		saveSettings: () => Promise.resolve(),
		register: (unload: () => void) => {
			unloads.push(unload);
		},
	};
	return { plugin, app, registry, visits, packs, unload: () => unloads.forEach((unload) => unload()) };
}

/** The tab, with the test renderer drawing what Obsidian would. */
function drawTab() {
	const made = fakePlugin();
	const tab = new CalloutStudioSettingsTab(made.app as unknown as App, made.plugin as unknown as SettingsTabPlugin);
	const harness = new DeclarativeHarness(tab);
	tab.update();
	return { ...made, tab, harness };
}

/** Every page in the tree (that the plugin does not draw itself), as page-id paths. */
function itemsPages(items: LooseDef[], path: string[] = []): string[][] {
	const found: string[][] = [];
	for (const item of items) {
		if (item.type === "page" && item.items) {
			const here = [...path, item.id ?? ""];
			found.push(here, ...itemsPages(item.items, here));
		} else if (item.items) {
			found.push(...itemsPages(item.items, path));
		}
	}
	return found;
}

/** The fake window the tab's frames come from. */
const win = (tab: CalloutStudioSettingsTab): FakeWindow =>
	tab.containerEl.ownerDocument.defaultView as unknown as FakeWindow;

describe("the settings tab as a tree", () => {
	it("lays the main page out in its boxes, in order", () => {
		const { harness } = drawTab();
		// The danger zone ends the settings; the footer, with the globe, the
		// links, License and the version, comes after it.
		assert.deepEqual(
			harness.rendered.map((box) => box.def.id),
			[
				"banners",
				"callouts",
				"colors-and-icons",
				"callout-style",
				"menus-and-commands",
				"website",
				"import-export",
				"danger-zone",
				"footer",
			],
		);
		assert.equal(harness.rendered[0]!.groupEl.isShown(), false, "no notices, so no box");
	});

	it("keeps what callouts are drawn from together, under the callouts and before the global styling", () => {
		const { harness } = drawTab();
		const box = (id: string) => harness.rendered.find((candidate) => candidate.def.id === id)!;
		const rowsOf = (id: string): (string | undefined)[] => box(id).children.map((row) => row.def.name);
		// The saved palettes (a page) and the icon libraries (a row that opens the
		// window Pick an icon opens too) - the two things a callout's color and icon come from.
		assert.equal(box("colors-and-icons").def.heading, t("settings.colorsAndIcons"));
		assert.deepEqual(rowsOf("colors-and-icons"), [t("settings.customPalettes"), t("iconLibraries.title")]);
		// The first box is the callouts and the fallback, no longer the palettes.
		assert.equal(rowsOf("callouts").includes(t("settings.customPalettes")), false);
		assert.ok(rowsOf("callouts").includes(t("settings.fallbackCallout")));
		assert.ok(rowsOf("callouts").includes(t("settings.myCalloutTypes")));
	});

	it("marks every box, at every depth, with the plugin's box class and keeps the classes it had", () => {
		const { tab, harness } = drawTab();
		for (const box of harness.rendered)
			assert.ok(box.groupEl.hasClass("cs-box"), `${box.def.id} carries the box class`);
		assert.ok(
			harness.rendered.find((box) => box.def.id === "callouts")!.groupEl.hasClass("cs-callouts-box"),
			"and keeps the class it already had",
		);
		// The pages' own boxes too (the lists, the style pages' groups).
		const pageBoxes = (items: LooseDef[]): LooseDef[] =>
			items.flatMap((item) => [
				...(item.type === "group" || item.type === "list" ? [item] : []),
				...pageBoxes(item.items ?? []),
			]);
		const boxes = pageBoxes(tab.settingItems as LooseDef[]);
		assert.ok(boxes.length > 10, "the tree has many boxes");
		assert.deepEqual(
			boxes.filter((box) => !(box.cls ?? "").split(" ").includes("cs-box")).map((box) => box.id),
			[],
		);
	});

	it("has no Add new callout and no theme switch on the main page: the list's + adds a callout, the theme's page holds the switch", () => {
		const { harness } = drawTab();
		const names = harness.rendered.flatMap((box) => box.children.map((row) => row.def.name));
		assert.equal(names.includes("Add new callout"), false);
		assert.equal(names.includes("Use your theme's callout styles"), false);
		assert.equal(names.includes("Language"), false, "the language is the footer's globe now");
	});

	it("keys every box and row apart, on every page", () => {
		const { tab, harness } = drawTab();
		const pages = itemsPages(tab.settingItems as LooseDef[]);
		// Built-in callouts and the theme's are drawn by the plugin, so they are not here.
		assert.deepEqual(pages.map((path) => path.join(" › ")).sort(), [
			"autocomplete-and-metadata",
			"callouts-mine",
			"commands",
			"palettes",
			"right-click-menu",
			"style-block",
			"style-heading",
			"style-inline",
		]);
		for (const path of pages) harness.openPage(path);
		assert.deepEqual(harness.duplicateKeys, []);
	});

	it("keeps every ↺ out of sight while nothing differs from the default, on every page", () => {
		// The rule for the plugin's reset arrows (ui/resetArrow.ts): never dimmed, never
		// clickable with nothing to reset. A page that adds a ↺ of a third kind fails here.
		const { tab, harness } = drawTab();
		const resetLabel = t("settings.resetAction");
		const found: string[] = [];
		const showing: string[] = [];
		const inspect = (where: string, buttons: ButtonLike[]): void => {
			for (const button of buttons) {
				const el = button.extraSettingsEl as unknown as HTMLElement;
				if (!(el.dataset.csTooltip ?? "").startsWith(resetLabel)) continue;
				found.push(where);
				// Out of sight by keeping its room (`cs-reset-idle`) or by leaving the layout (`cs-hidden`).
				if (!el.hasClass("cs-reset-idle") && !el.hasClass("cs-hidden")) showing.push(where);
			}
		};
		for (const path of [[], ...itemsPages(tab.settingItems as LooseDef[])]) {
			if (path.length > 0) harness.openPage(path);
			else harness.draw();
			const page = path.join(" › ") || "main page";
			for (const box of harness.rendered) {
				inspect(`${page}: box ${box.def.heading ?? box.def.id}`, box.settingGroup.extraButtons);
				for (const row of box.children) inspect(`${page}: row ${row.def.name}`, row.setting.extraButtons);
			}
		}
		assert.deepEqual(showing, [], "a ↺ shows although nothing differs from the default");
		// Not a vacuous pass: the sliders, the three menus' headings, the commands' and the two pickers.
		assert.ok(found.length >= 20, `found only ${found.length} arrows`);
		assert.ok(
			found.some((where) => where.startsWith("right-click-menu: box")),
			"the right-click menu's arrows",
		);
		assert.ok(
			found.some((where) => where.startsWith("main page: row")),
			"the pickers' arrows",
		);
	});

	it("starts one visit per opening of the tab, and ends it when the tab is left", () => {
		const { tab, visits } = drawTab();
		assert.equal(visits.opened, 1);
		tab.update();
		assert.equal(visits.opened, 1, "a redraw is the same visit");
		tab.hide();
		assert.equal(visits.ended, 1);
		tab.update();
		assert.equal(visits.opened, 2, "opened again");
	});

	it("tells a language still missing once per visit, not on each redraw", () => {
		const made = fakePlugin();
		made.plugin.locales.isReady = () => false;
		made.registry.settings.language = "fr";
		const before = Notice.last;
		const tab = new CalloutStudioSettingsTab(
			made.app as unknown as App,
			made.plugin as unknown as SettingsTabPlugin,
		);
		const harness = new DeclarativeHarness(tab);
		tab.update();
		assert.equal(
			harness.rendered.some((box) => box.def.id === "language-box"),
			false,
			"no row for it",
		);
		const told = Notice.last;
		assert.notEqual(told, before, "a notice");
		assert.equal(told?.message, t("locale.notDownloaded", { name: "Français" }));
		tab.update();
		assert.equal(Notice.last, told, "a redraw is the same visit");
		tab.hide();
		tab.update();
		assert.notEqual(Notice.last, told, "told again on the next opening");
	});

	it("is what the settings search finds, without the built-in callouts", () => {
		const { tab } = drawTab();
		const names = (query: string): string[] => searchSettings(tab.settingItems, query).map((hit) => hit.name);
		assert.ok(names("fallback").includes(t("settings.fallbackCallout")));
		assert.ok(names("palette").includes(t("settings.customPalettes")));
		assert.ok(
			names("icon libraries").includes(t("iconLibraries.title")),
			"the Icon libraries page, by its name (a page that draws itself is found by nothing else)",
		);
		assert.deepEqual(names("recite"), ["Recite"]);
		assert.ok(names("corner").length >= 3);
		assert.ok(!names("warning").includes("Warning"), "a built-in callout is not a search result");
	});

	it("draws the page again on the next frame when a callout is added, and stops when the plugin unloads", () => {
		const { tab, harness, registry, unload } = drawTab();
		const before = (tab as unknown as { updateCount: number }).updateCount;
		registry.add({ ...RECITE, id: "memo", displayName: "Memo" });
		win(tab).flushFrames();
		assert.equal((tab as unknown as { updateCount: number }).updateCount, before + 1);
		assert.ok(harness.rows().some((row) => row.def.name === t("settings.myCalloutTypes")));
		assert.deepEqual(
			searchSettings(tab.settingItems, "memo").map((hit) => hit.name),
			["Memo"],
		);
		unload();
		registry.add({ ...RECITE, id: "later", displayName: "Later" });
		win(tab).flushFrames();
		win(tab).flushTimers();
		assert.equal((tab as unknown as { updateCount: number }).updateCount, before + 1, "nothing after the unload");
	});
	it("ends the Icon libraries row with its count, and draws it again only when the count changes", () => {
		const { tab, harness, packs, unload } = drawTab();
		const total = ICON_SOURCE_IDS.length;
		const builtIn = ICON_SOURCE_IDS.filter((id) => libraryFiles(id).length === 0).length;
		const value = (): unknown => harness.row(t("iconLibraries.title"))?.def.displayValue;
		const updates = (): number => (tab as unknown as { updateCount: number }).updateCount;
		assert.equal(value(), t("settings.iconLibrariesCount", { available: builtIn, total }));

		const before = updates();
		packs.notify();
		win(tab).flushFrames();
		assert.equal(updates(), before, "a pack change that leaves the count alone draws nothing");

		for (const id of ICON_SOURCE_IDS) libraryFiles(id).forEach((file) => packs.files.add(file));
		packs.notify();
		win(tab).flushFrames();
		assert.equal(updates(), before + 1);
		assert.equal(value(), t("settings.iconLibrariesAll", { total }));

		unload();
		packs.files.clear();
		packs.notify();
		win(tab).flushFrames();
		win(tab).flushTimers();
		assert.equal(updates(), before + 1, "nothing after the unload");
	});

	it("draws no count for Icon libraries until the pack folder has been looked at", () => {
		const made = fakePlugin();
		made.packs.isOnDevice = () => undefined;
		const tab = new CalloutStudioSettingsTab(
			made.app as unknown as App,
			made.plugin as unknown as SettingsTabPlugin,
		);
		const harness = new DeclarativeHarness(tab);
		tab.update();
		assert.equal(harness.row(t("iconLibraries.title"))?.def.displayValue, undefined);
	});

	it("looks at the pack folder once per visit, to catch a file a sync brought", () => {
		const { tab, packs } = drawTab();
		assert.equal(packs.looks, 1);
		tab.update();
		assert.equal(packs.looks, 1, "a redraw is the same visit");
		tab.hide();
		tab.update();
		assert.equal(packs.looks, 2);
	});

	it("looks whether the vault is published on opening, but not on a phone, which sets no site up", async () => {
		const looksOn = async (device: Device): Promise<number> => {
			const restore = setDevice(device);
			try {
				const made = fakePlugin();
				// What the offer remembers on this device: nothing offered yet.
				Object.assign(made.plugin, { localState: { webExport: {}, setWebExport: () => {} } });
				// The look for the website offer goes on to the vault; this one has
				// none, so the look ends there, and the offer with it.
				let reads = 0;
				Object.defineProperty(made.app, "vault", {
					get: () => {
						reads++;
						return undefined;
					},
				});
				const tab = new CalloutStudioSettingsTab(
					made.app as unknown as App,
					made.plugin as unknown as SettingsTabPlugin,
				);
				new DeclarativeHarness(tab);
				tab.update();
				await new Promise((resolve) => setTimeout(resolve, 0));
				return reads;
			} finally {
				restore();
			}
		};
		assert.ok((await looksOn("computer")) > 0);
		assert.ok((await looksOn("narrowTablet")) > 0, "an iPad in Slide Over is no phone");
		assert.equal(await looksOn("phone"), 0);
	});

	it("draws the Website row again at an opening only if the device changed under it, as a foldable folded shut does", () => {
		const restore = setDevice("tablet");
		try {
			const { tab, harness } = drawTab();
			const updates = (): number => (tab as unknown as { updateCount: number }).updateCount;
			const website = () => harness.row("Publish to the web")!;
			assert.equal(website().setting.components.length, 1, "a tablet's row has its button");
			const before = updates();

			// Opening draws the tree last built; on the same device, nothing more.
			tab.hide();
			harness.draw();
			win(tab).flushFrames();
			assert.equal(updates(), before);

			// Folded shut while the settings were closed: the opening finds out.
			tab.hide();
			setDevice("phone");
			harness.draw();
			win(tab).flushFrames();
			assert.equal(updates(), before + 1);
			assert.deepEqual(website().setting.components, []);
			assert.equal(website().def.desc, t("web.phoneDesc"));
		} finally {
			restore();
		}
	});
});

describeInEachObsidian("what a visit watches, on the sub-pages", (obsidian) => {
	const globals = globalThis as { createSvg?: unknown };
	// The mascot is drawn only where Obsidian's `createSvg` is (ui/mascot/brushMascot.ts).
	before(() => {
		globals.createSvg = (tag: string, options?: unknown) =>
			(globalThis as unknown as { createEl(tag: string, options?: unknown): FakeElement }).createEl(tag, options);
	});
	after(() => {
		delete globals.createSvg;
	});

	/** The tab, open, with nothing of the user's in any list. */
	function openTab() {
		const made = fakePlugin();
		made.registry.remove(RECITE.id);
		const keymap = new TestKeymap();
		Object.assign(made.app, { keymap, scope: new TestScope() });
		const tab = new CalloutStudioSettingsTab(
			made.app as unknown as App,
			made.plugin as unknown as SettingsTabPlugin,
		);
		const harness = new DeclarativeHarness(tab, obsidian);
		tab.update();
		return { tab, harness, keymap };
	}

	for (const page of ["callouts-mine", "palettes", "commands"]) {
		it(`brings the mascot to the empty list of ${page}, and puts it away when the tab is left`, () => {
			const { tab, harness } = openTab();
			harness.openPage([page]);
			dom.document.flushMutations();
			const slot = harness.pageRootEl.querySelector<HTMLElement>(".cs-mascot-slot");
			assert.ok(slot, "an empty list keeps a place for the mascot");
			assert.equal(slot.querySelectorAll("svg").length, 1, "and the mascot is in it");
			tab.hide();
			assert.equal(slot.querySelectorAll("svg").length, 0);
		});
	}

	it("brings the mascot to the next page opened in the same visit too", () => {
		const { tab, harness } = openTab();
		harness.openPage(["palettes"]);
		dom.document.flushMutations();
		harness.closePage();
		harness.openPage(["commands"]);
		dom.document.flushMutations();
		assert.equal(harness.pageRootEl.querySelectorAll(".cs-mascot-slot svg").length, 1);
		tab.hide();
	});

	it("gives Escape to a picker open on a sub-page, not to the settings window", () => {
		const { tab, harness, keymap } = openTab();
		harness.openPage(["palettes"]);
		let closes = 0;
		const release = captureMenuEscape(
			harness.pageEl,
			() => true,
			() => closes++,
		);
		assert.equal(keymap.scopes.length, 1, "the picker listens before the settings window does");
		const event = { key: "Escape", preventDefault: () => {}, stopPropagation: () => {} };
		keymap.handle(event as unknown as KeyboardEvent);
		assert.equal(closes, 1);
		release();
		tab.hide();
	});
});
