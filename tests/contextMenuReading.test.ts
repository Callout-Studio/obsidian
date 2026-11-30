/**
 * tests/contextMenuReading.test.ts — the right-click menu in reading view.
 *
 * Obsidian opens no menu of its own on a callout's text or title in reading
 * view, so there is nothing for the plugin's menu patches to add to: the
 * plugin opens one itself, from each window's bubble phase. What is pinned
 * here is when it does and, as much, when it stays out of the way — another
 * menu already answered, the default was prevented, a touch screen's long
 * press, the setting off, a surface that is not reading view.
 */
import assert from "node:assert";
import { beforeEach, describe, it } from "node:test";
// Listed first: importing it installs the DOM globals before anything under
// test loads (see tests/support/fakeDom.ts).
import { el, FakeElement } from "./support/fakeDom";
import { asEditor, editor } from "./support/fakeEditor";
import { createdMenus, type Menu } from "./support/obsidianStub";
import { MarkdownView } from "obsidian";
import type { MarkdownPostProcessorContext, WorkspaceLeaf } from "obsidian";
import { CalloutRegistry } from "../src/manager/CalloutRegistry";
import { t } from "../src/i18n";
import { answerReadingContextMenu } from "../src/editor/contextmenu/index";
import { rememberReadingSection } from "../src/editor/contextmenu/readingSections";

// The pointer target is classified with `instanceof Element`, which the fake
// DOM does not install on its own.
(globalThis as Record<string, unknown>).Element ??= FakeElement;

type Plugin = Parameters<typeof answerReadingContextMenu>[0];

const NOTE = "> [!warning] Careful\n> body";

/** A reading view showing NOTE, its one section remembered, and a plugin around it. */
function readingCase() {
	const body = el({ tag: "p", text: "body" });
	const section = el({
		cls: "el-div",
		children: [el({ cls: "callout", attrs: { "data-callout": "warning" }, children: [body] })],
	});
	const outside = el({ tag: "p", text: "prose" });
	const preview = el({ cls: "markdown-reading-view", children: [section, outside] });
	const container = el({ children: [preview] });
	const ed = editor(NOTE);
	rememberReadingSection(
		section as unknown as HTMLElement,
		{
			sourcePath: "note.md",
			getSectionInfo: () => ({ lineStart: 0, lineEnd: 1, text: ed.getValue() }),
		} as unknown as MarkdownPostProcessorContext,
	);
	const view = Object.assign(new MarkdownView(undefined as unknown as WorkspaceLeaf), {
		containerEl: container,
		editor: asEditor(ed),
		file: { path: "note.md" },
		previewMode: { containerEl: preview },
	});
	const registry = new CalloutRegistry();
	registry.load(null);
	const plugin = {
		app: { workspace: { getLeavesOfType: () => [{ view }] } },
		registry,
		settings: registry.settings,
	} as unknown as Plugin;
	return { body, outside, container, plugin, settings: registry.settings };
}

/** A right-click on `target`, recording whether its default was prevented. */
function rightClick(target: unknown, pointerType = "mouse") {
	return {
		target,
		clientX: 10,
		clientY: 20,
		pointerType,
		defaultPrevented: false,
		preventDefault() {
			this.defaultPrevented = true;
		},
	};
}

function answer(plugin: Plugin, event: ReturnType<typeof rightClick>, answered = new WeakSet<Event>()) {
	const injected = new WeakSet<Menu>();
	const before = createdMenus.length;
	answerReadingContextMenu(plugin, event as unknown as MouseEvent, answered, injected as never);
	const menu = createdMenus.length > before ? createdMenus[createdMenus.length - 1] : undefined;
	return { menu, injected };
}

describe("answerReadingContextMenu", () => {
	let c: ReturnType<typeof readingCase>;
	beforeEach(() => {
		c = readingCase();
	});

	it("opens the plugin's menu on a reading-view callout nothing else answered", () => {
		const event = rightClick(c.body);
		const { menu, injected } = answer(c.plugin, event);

		assert.ok(menu, "a menu was opened");
		assert.ok(menu.items.length > 0, "with the callout's items in it");
		// Reading view does not edit the note, so its menu does not offer to.
		const titles = menu.items.map((item) => item.title);
		for (const key of [
			"contextMenu.setFoldClosed",
			"contextMenu.setFoldOpen",
			"contextMenu.setFoldNone",
		] as const) {
			assert.ok(!titles.includes(t(key)), `no "${t(key)}"`);
		}
		assert.strictEqual(menu.showEvent, event as unknown as MouseEvent, "at the pointer");
		assert.strictEqual(event.defaultPrevented, true);
		// Marked as filled, so the showAtMouseEvent patch does not add them twice.
		assert.ok(injected.has(menu));
	});

	it("stays out when another menu already answered the event", () => {
		const event = rightClick(c.body);
		const answered = new WeakSet<Event>([event as unknown as Event]);
		assert.strictEqual(answer(c.plugin, event, answered).menu, undefined);
	});

	it("stays out when a handler before it prevented the default", () => {
		const event = rightClick(c.body);
		event.defaultPrevented = true;
		assert.strictEqual(answer(c.plugin, event).menu, undefined);
	});

	it("leaves a touch screen's long press to text selection", () => {
		const event = rightClick(c.body, "touch");
		assert.strictEqual(answer(c.plugin, event).menu, undefined);
		assert.strictEqual(event.defaultPrevented, false);
	});

	it("stays out when the context menu is turned off", () => {
		c.settings.contextMenu.enabled = false;
		assert.strictEqual(answer(c.plugin, rightClick(c.body)).menu, undefined);
	});

	it("stays out when every item of that callout's menu is hidden", () => {
		c.settings.contextMenu.items.regular = c.settings.contextMenu.items.regular.map((item) => ({
			...item,
			enabled: false,
		}));
		assert.strictEqual(answer(c.plugin, rightClick(c.body)).menu, undefined);
	});

	it("stays out when every item left on is one that changes the note", () => {
		// Reading view leaves those out, so this menu would open empty.
		c.settings.contextMenu.items.regular = [{ id: "foldDefaults", enabled: true }];
		const event = rightClick(c.body);
		assert.strictEqual(answer(c.plugin, event).menu, undefined);
		assert.strictEqual(event.defaultPrevented, false);
	});

	it("does nothing on text that is no callout", () => {
		const event = rightClick(c.outside);
		assert.strictEqual(answer(c.plugin, event).menu, undefined);
		assert.strictEqual(event.defaultPrevented, false);
	});

	it("finds the target of a right-click in a pop-out, whose Element is another window's", () => {
		// A pop-out's nodes fail `instanceof` against this window's Element;
		// Obsidian's `instanceOf` also asks the node's own window. Modelled by a
		// foreign Element here and a node that recognises its own.
		const g = globalThis as Record<string, unknown>;
		const saved = g.Element;
		g.Element = class Element {};
		const own = c.body.instanceOf.bind(c.body);
		(c.body as unknown as { instanceOf: (type: { name: string }) => boolean }).instanceOf = (type) =>
			type.name === "Element" || own(type as never);
		try {
			assert.ok(answer(c.plugin, rightClick(c.body)).menu);
		} finally {
			g.Element = saved;
		}
	});

	it("takes a text node's element when the right-click lands on text", () => {
		const text = c.body.childNodes[0];
		assert.ok(text && !("tagName" in text), "the paragraph's text node");
		assert.ok(answer(c.plugin, rightClick(text)).menu);
	});

	it("leaves editors to Obsidian's own editor menu", () => {
		// An inline pill resolves in Live Preview too, but there Obsidian opens
		// its editor menu, which the plugin fills instead.
		const pill = el({ tag: "span", cls: "cs-inline-callout", attrs: { "data-callout": "tip" } });
		c.container.appendChild(
			el({ cls: "markdown-source-view is-live-preview", children: [el({ cls: "cm-editor", children: [pill] })] }),
		);
		assert.strictEqual(answer(c.plugin, rightClick(pill)).menu, undefined);
	});
});
