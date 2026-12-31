/** Synthetic, offline Obsidian services shared by documentation scenes. */
import { MarkdownRenderer, Component, TFile } from "obsidian";
import { CalloutRegistry } from "../../src/manager/CalloutRegistry.ts";
import { CSSInjector } from "../../src/manager/CSSInjector.ts";
import { createCalloutReadingPostProcessor } from "../../src/reading/calloutPostProcessor.ts";
import { PACK_MANIFEST } from "../../src/icons/data/packManifest.ts";
import { mountSettingsPage } from "./settingsPage.mjs";
import manifest from "../../manifest.json";

export function makeHost() {
	const texts = new Map(), files = new Map(), caches = new Map();
	const app = {
		appId: "user-guide-fixture",
		isDarkMode: () => document.body.classList.contains("theme-dark"),
		customCss: { theme: "", snippets: [], enabledSnippets: new Set() },
		vault: {
			configDir: ".obsidian", getName: () => "Documentation", getMarkdownFiles: () => [...files.values()], getConfig: () => true,
			getAbstractFileByPath: path => files.get(path) ?? null,
			read: async file => texts.get(file.path) ?? "", cachedRead: async file => texts.get(file.path) ?? "",
			on: () => ({}), offref() {},
			adapter: {
				exists: async path => texts.has(path), stat: async () => null,
				read: async path => texts.get(path) ?? "", list: async () => ({ files: [], folders: [] }),
				write: async () => { throw new Error("Documentation scenes cannot write vault files"); },
			},
		},
		metadataCache: { getCache: path => caches.get(path) ?? null, getFileCache: file => caches.get(file.path) ?? null, on: () => ({}), offref() {} },
		workspace: {
			containerEl: document.body, trigger() {}, getLeavesOfType: () => [], iterateAllLeaves() {},
			getActiveViewOfType: () => null, getActiveFile: () => null, getMostRecentLeaf: () => null,
			on: () => ({}), offref() {}, onLayoutReady(callback) { callback(); },
		},
		commands: { commands: {}, listCommands: () => [], findCommand: () => null },
		hotkeyManager: { getHotkeys: () => [], getDefaultHotkeys: () => [] },
		keymap: { pushScope() {}, popScope() {} }, scope: { register() {}, unregister() {} },
	};
	const registry = new CalloutRegistry(); registry.load(null);
	const cssInjector = new CSSInjector(app, registry);
	const plugin = {
		app, registry, cssInjector, settings: registry.settings, settingsEditOpen: false,
		manifest: { id: "callout-studio", name: "Callout Studio", version: manifest.version, dir: ".obsidian/plugins/callout-studio" },
		settingsWriter: { isFrozen: false, isDestroyed: false, matchesLastWrite: () => true },
		localState: {
			iconCategory: () => "all", setIconCategory() {},
			emojiSkinTone: 0, setEmojiSkinTone() {}, quickInsertSource: "all", setQuickInsertSource() {},
			// Export → Website's memory; a scene sets it to open on a service.
			webExport: {}, setWebExport(next) { this.webExport = next; },
		},
		icons: { packs: { state: () => "unavailable", isOnDevice: () => false, info: id => PACK_MANIFEST[id], onChange: () => () => {}, loadAllFromDisk: async () => {} }, deleteLibrary: async () => {} },
		locales: { isReady: () => true, state: () => "ready", onChange: () => () => {} }, ensureLocale: async () => true, applyLocaleChange() {},
		customCommands: { list: () => [], migrateCalloutId() {}, refresh() {} },
		saveSettings: async () => {}, ensureIconArtwork: async () => {}, ensureIconArtworkFor: async () => {},
		refreshCallouts() {}, refreshRenderModes() {}, hasIconFetchFailed: () => false,
		runVaultScan: async () => 0, onIconCacheChange: () => () => {}, register() {}, registerEvent() {}, registerDomEvent() {},
		restyleUncustomizedFallbackRows: () => registry.restyleUncustomizedFallbackRows(),
	};
	plugin.seedNote = (path, text) => {
		const file = Object.assign(new TFile(), { path, basename: path.replace(/.*\//, "").replace(/\.md$/, ""), extension: "md", stat: { mtime: 1, ctime: 1, size: text.length } });
		texts.set(path, text); files.set(path, file);
		const headings = text.split("\n").flatMap((line, number) => {
			const match = /^(#{1,6})\s+(.*)$/.exec(line);
			return match ? [{ heading: match[2], level: match[1].length, position: { start: { line: number, col: 0 }, end: { line: number, col: line.length } } }] : [];
		});
		caches.set(path, { headings });
		return file;
	};
	const processReading = createCalloutReadingPostProcessor(plugin);
	globalThis.__CS_GUIDE_POSTPROCESS__ = element => {
		processReading(element, { getSectionInfo: () => null });
		cssInjector.paintIcons(element);
	};
	// The generated CSS lives in adopted sheets, which a window gets only when met.
	cssInjector.adoptInto(document);
	cssInjector.inject(false);
	return plugin;
}

export function sceneMeta(title, description, selector = "#guide-scene") { return { selector, title, description }; }

/** A scene's components finish drawing on their own time; wait for what the picture shows. */
export async function waitFor(predicate, what) {
	for (let turn = 0; turn < 300; turn++) {
		if (predicate()) return;
		await new Promise(resolve => setTimeout(resolve, 10));
	}
	throw new Error(`The guide scene never showed ${what}`);
}

/**
 * Obsidian adds a menu to <body>. Keep the real one inside the picture, at
 * `left`, `top` of `host`, with a line between its sections as Obsidian draws
 * them, and make the picture tall enough to hold it.
 */
export function placeMenu(host, left, top, { fit = true } = {}) {
	const menuEl = document.querySelector("body > .menu");
	if (!menuEl) throw new Error("The scene did not open Obsidian's menu");
	let section;
	for (const item of [...menuEl.querySelectorAll(".menu-item")]) {
		if (section !== undefined && item.dataset.section !== section) item.before(createDiv({ cls: "menu-separator" }));
		section = item.dataset.section;
	}
	host.style.position = "relative";
	host.appendChild(menuEl);
	// Obsidian lets a menu be as tall as its window. Here that would be the
	// picture, which is still short: it grows only below, by the menu's height.
	Object.assign(menuEl.style, { position: "absolute", left: `${left}px`, top: `${top}px`, maxHeight: "none" });
	if (fit) {
		const bottom = menuEl.getBoundingClientRect().bottom - host.getBoundingClientRect().top + 20;
		if (bottom > host.getBoundingClientRect().height) {
			host.style.boxSizing = "border-box";
			host.style.height = `${bottom}px`;
		}
	}
	return menuEl;
}

/**
 * The `top` for a menu on a callout that was right-clicked: just under the text,
 * which it would hide, and still on the callout, where the pointer was.
 */
export function underText(host, calloutEl) {
	return calloutEl.querySelector(".callout-content").lastElementChild.getBoundingClientRect().bottom - host.getBoundingClientRect().top + 4;
}

/** A short search leaves the icon picker mostly empty; close it up under the last row. */
export function trimEmptyGrid(modalEl) {
	const content = modalEl.querySelector(".icon-picker-content");
	const cells = [...modalEl.querySelectorAll(".icon-picker-cell")];
	if (!content || cells.length === 0) return;
	const bottom = Math.max(...cells.map(cell => cell.getBoundingClientRect().bottom));
	const spare = content.getBoundingClientRect().bottom - bottom - 24;
	if (spare > 0) modalEl.style.height = `${modalEl.getBoundingClientRect().height - spare}px`;
}

export function openModal(modal, metadata = {}) {
	modal.open(); modal.modalEl.setAttribute("id", "guide-scene");
	return { selector: "#guide-scene", ...metadata };
}

/** What a settings flow is handed (src/settings/sections/types.ts), for a still picture. */
export function settingsContext(plugin) {
	return { app: plugin.app, plugin, redraw() {}, registerDisposer() {} };
}

/** The settings as Obsidian draws them; see settingsPage.mjs for the options. */
export function mountSettings(plugin, options = {}) {
	return mountSettingsPage(plugin, options);
}

export async function renderMarkdown(plugin, parent, markdown) {
	const component = new Component(); component.load();
	await MarkdownRenderer.render(plugin.app, markdown, parent, "Guide example.md", component);
	plugin.cssInjector.paintIcons(parent);
	return parent;
}

export async function mountNote(plugin, markdown, metadata = {}) {
	const panel = document.body.createDiv({ cls: "guide-note markdown-preview-view", attr: { id: "guide-scene" } });
	const content = panel.createDiv({ cls: "markdown-rendered" });
	await renderMarkdown(plugin, content, markdown);
	return { selector: "#guide-scene", ...metadata };
}

export function seedExample(plugin, overrides = {}) {
	const def = { id: "project", displayName: "Project", icon: { type: "lucide", value: "bookmark" }, colorLight: "#7c3aed", colorDark: "#a78bfa", foldable: true, defaultFolded: false, builtIn: false, source: "user", ...overrides };
	plugin.registry.add(def); plugin.cssInjector.inject(false);
	return def;
}
