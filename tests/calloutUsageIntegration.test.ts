import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import type { App, Menu, MenuItem, Plugin, TFile } from "obsidian";
import { getCalloutOccurrenceIndex } from "../src/usage/occurrenceService";
import { addUsageMenuItem } from "../src/usage/usageMenuItem";
import { registerOccurrenceIndex } from "../src/usage/registerOccurrenceIndex";
import { t } from "../src/i18n";
import "./support/fakeDom";

// Async index scheduling needs real timers rather than the fake DOM's queue.
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
before(() => {
	Object.defineProperty(globalThis, "window", { configurable: true, value: globalThis });
});
after(() => {
	if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
	else Reflect.deleteProperty(globalThis, "window");
});

function harness(contents: Record<string, string>) {
	const files = Object.keys(contents).map((path) => ({ path, stat: { mtime: 1, size: contents[path]!.length } }));
	let reads = 0;
	const app = {
		workspace: { getLeavesOfType: () => [] },
		vault: {
			getMarkdownFiles: () => files,
			getAbstractFileByPath: (path: string) => files.find((file) => file.path === path),
			cachedRead: (file: TFile) => {
				reads++;
				return Promise.resolve(contents[file.path]!);
			},
		},
	} as unknown as App;
	return { app, reads: () => reads };
}

function fakeMenu() {
	let title: string | DocumentFragment = "";
	let click: (() => unknown) | undefined;
	let hide = (): void => {};
	const item = {
		setTitle(value: string | DocumentFragment) {
			title = value;
			return this;
		},
		setIcon() {
			return this;
		},
		setSection() {
			return this;
		},
		setDisabled() {
			return this;
		},
		onClick(callback: () => unknown) {
			click = callback;
			return this;
		},
	};
	const menu = {
		setUseNativeMenu() {
			return this;
		},
		onHide(callback: () => void) {
			hide = callback;
		},
		addItem(callback: (value: MenuItem) => void) {
			callback(item as unknown as MenuItem);
			return this;
		},
	} as unknown as Menu;
	return {
		menu,
		title: () => (typeof title === "string" ? title : title.textContent),
		countNode: () =>
			typeof title === "string"
				? undefined
				: Array.from(title.childNodes).find(
						(node) =>
							node.nodeType === Node.ELEMENT_NODE &&
							(node as HTMLElement).classList.contains("cs-usage-menu-count"),
					),
		hide: () => hide(),
		click: () => click?.(),
	};
}

describe("shared callout usage surfaces", () => {
	it("unions definition aliases without double-counting files or merging fallback identities", async () => {
		const { app } = harness({ "one.md": "[!note] [!alias] [!not-saved]", "two.md": "[!alias]" });
		const index = getCalloutOccurrenceIndex(app);
		await index.ensureFresh();
		const query = index.query(["note", "alias", "alias"]);
		assert.equal(query.totalCount, 3);
		assert.equal(query.fileCount, 2);
		assert.equal(index.query(["note"]).totalCount, 1);
		assert.equal(index.query(["not-saved"]).totalCount, 1);
		index.dispose();
	});

	it("never presents read failure as an exact zero in menus", async () => {
		const { app } = harness({ "locked.md": "[!note]" });
		app.vault.cachedRead = () => Promise.reject(new Error("unreadable"));
		const menu = fakeMenu();
		addUsageMenuItem(menu.menu, app, ["note"]);
		const index = getCalloutOccurrenceIndex(app);
		await index.ensureFresh();
		assert.equal(menu.title(), t("usage.menuIncomplete"));
		menu.hide();
		index.dispose();
	});

	it("registers invalidations without a startup read and disposes on unload", () => {
		const { app, reads } = harness({ "a.md": "[!unknown]" });
		const events: string[] = [];
		const workspaceEvents: string[] = [];
		const disposers: Array<() => void> = [];
		app.vault.on = ((event: string) => {
			events.push(event);
			return {};
		}) as typeof app.vault.on;
		app.workspace = {
			on: (event: string) => {
				workspaceEvents.push(event);
				return {};
			},
		} as unknown as App["workspace"];
		registerOccurrenceIndex({
			app,
			registerEvent() {},
			register: (cb: () => void) => disposers.push(cb),
		} as unknown as Plugin);
		const index = getCalloutOccurrenceIndex(app);
		assert.equal(index.status, "idle");
		assert.equal(reads(), 0);
		assert.deepEqual(events, ["create", "modify", "delete", "rename"]);
		assert.deepEqual(workspaceEvents, ["editor-change", "file-open", "layout-change"]);
		disposers.forEach((dispose) => dispose());
		assert.equal(index.status, "disposed");
	});
});
