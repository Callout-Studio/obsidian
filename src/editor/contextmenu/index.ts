/**
 * editor/contextmenu/index.ts — Right-click context menu integration.
 *
 * Patches Obsidian's Menu class (via monkey-around) and listens on the
 * "editor-menu" workspace event to inject callout-specific actions when the
 * user right-clicks a callout in source view, live preview, or reading view.
 *
 * The injection machinery here is role-agnostic; role detection lives in
 * resolve.ts and the actual items in items.ts (config-driven per role).
 */
import { around, dedupe } from "monkey-around";
import { MarkdownView, Menu, type MenuPositionDef } from "obsidian";
import type CalloutStudioPlugin from "../../main";
import { findMarkdownViewForTarget, resolveContext, type PointerContext } from "./resolve";
import { addItems, hasItems } from "./items";
import { isReadOnlyPreviewTarget, stripEditingItems } from "./readOnlyPreview";
import { rememberReadingSection } from "./readingSections";
import { watchWindowDocuments } from "../../manager/windowDocuments";

const MENU_MOUSE_PATCH_KEY = "callout-studio-context-menu.show-at-mouse-event@obsidian-plugin-callout-studio";
const MENU_POSITION_PATCH_KEY = "callout-studio-context-menu.show-at-position@obsidian-plugin-callout-studio";
const MENU_TRIGGER_MAX_AGE_MS = 750;
const MENU_TRIGGER_POSITION_TOLERANCE_PX = 12;

export function registerContextMenu(plugin: CalloutStudioPlugin): void {
	const injectedMenus = new WeakSet<Menu>();
	// The pointer events some menu was opened for, so the reading-view path at
	// the end can tell a right-click that was already answered.
	const answeredEvents = new WeakSet<Event>();
	let lastTrigger: PointerContext | null = null;

	// Reading view's source positions are public only through the context a
	// post-processor is handed; this one just remembers it (readingSections.ts).
	plugin.registerMarkdownPostProcessor(rememberReadingSection);

	// Capture-phase listener keeps lastTrigger fresh for all three paths below.
	plugin.registerDomEvent(
		activeDocument,
		"contextmenu",
		(event) => {
			lastTrigger = capturePointerContext(event);
		},
		{ capture: true },
	);

	// Primary path: Obsidian fires "editor-menu" for Source and Live Preview
	// right-clicks. Most reliable for editor surfaces.
	plugin.registerEvent(
		plugin.app.workspace.on("editor-menu", (menu, _editor, info) => {
			const view =
				info instanceof MarkdownView
					? info
					: lastTrigger
						? findMarkdownViewForTarget(plugin, lastTrigger.targetEl)
						: null;
			if (!view) return;
			const trigger = getRecentTriggerForView(lastTrigger, view);
			if (!trigger) return;
			maybeAddItems(plugin, menu, trigger, injectedMenus);
		}),
	);

	// Backup path A: patch showAtMouseEvent to catch menus opened outside the
	// workspace event (e.g. reading view, third-party code paths). Also
	// refreshes lastTrigger so path B can use the same snapshot.
	// Backup path B: patch showAtPosition for touch/keyboard-opened menus;
	// matched against lastTrigger by position tolerance + timestamp.
	const uninstallPatch = around(Menu.prototype, {
		showAtMouseEvent(old) {
			return dedupe(MENU_MOUSE_PATCH_KEY, old, function (this: Menu, event: MouseEvent) {
				answeredEvents.add(event);
				const trigger = capturePointerContext(event);
				if (trigger) {
					lastTrigger = trigger;
					maybeAddItems(plugin, this, trigger, injectedMenus);
				}
				return old?.apply(this, [event]) ?? this;
			});
		},
		showAtPosition(old) {
			return dedupe(
				MENU_POSITION_PATCH_KEY,
				old,
				function (this: Menu, position: MenuPositionDef, doc?: Document) {
					const trigger = getMatchingRecentTrigger(lastTrigger, position, doc);
					if (trigger) {
						maybeAddItems(plugin, this, trigger, injectedMenus);
					}
					return old?.apply(this, [position, doc]) ?? this;
				},
			);
		},
	});

	// plugin.register ensures the patch is removed when the plugin unloads.
	plugin.register(uninstallPatch);

	// Last path: reading view opens no menu at all on a callout's text or
	// title — only on links and the like — so the paths above have nothing to
	// add to there. A window's bubble phase runs after every handler below it,
	// so this opens a menu only when nothing else answered. Every window that
	// draws a note listens, met as windowDocuments.ts finds it — the main one
	// and each pop-out — and stops when it closes or the plugin unloads.
	const onContextMenu = (event: MouseEvent): void =>
		answerReadingContextMenu(plugin, event, answeredEvents, injectedMenus);
	const listening = new Map<Document, () => void>();
	watchWindowDocuments(
		plugin,
		(doc) => {
			const win = doc.defaultView;
			if (!win || listening.has(doc)) return;
			win.addEventListener("contextmenu", onContextMenu);
			listening.set(doc, () => win.removeEventListener("contextmenu", onContextMenu));
		},
		(doc) => {
			listening.get(doc)?.();
			listening.delete(doc);
		},
	);
	plugin.register(() => {
		for (const stop of listening.values()) stop();
		listening.clear();
	});
}

/**
 * Open this plugin's own menu for a right-click in reading view that nothing
 * else answered — no other menu opened for it, and its default not prevented.
 */
export function answerReadingContextMenu(
	plugin: CalloutStudioPlugin,
	event: MouseEvent,
	answeredEvents: WeakSet<Event>,
	injectedMenus: WeakSet<Menu>,
): void {
	if (event.defaultPrevented || answeredEvents.has(event)) return;
	// A long press on a touch screen selects text; it is not a request for a
	// menu, and taking it over would cost the user that selection.
	if ("pointerType" in event && event.pointerType === "touch") return;
	if (!plugin.settings.contextMenu.enabled) return;

	const trigger = capturePointerContext(event);
	const context = trigger ? resolveContext(plugin, trigger) : null;
	if (context?.surface !== "reading") return;
	// Asked of the items reading view keeps, not of every enabled one: a menu
	// whose only items change the note would otherwise open empty.
	if (!hasItems(plugin, context)) return;

	const menu = new Menu();
	injectedMenus.add(menu);
	menu.onHide(() => injectedMenus.delete(menu));
	addItems(plugin, menu, context);
	event.preventDefault();
	menu.showAtMouseEvent(event);
}

// Guard: skip if the menu was already injected (deduplicate across the three
// injection paths) or if the feature is disabled in settings.
function maybeAddItems(
	plugin: CalloutStudioPlugin,
	menu: Menu,
	trigger: PointerContext,
	injectedMenus: WeakSet<Menu>,
): void {
	if (injectedMenus.has(menu)) return;

	// Ahead of the settings gate, deliberately. A user who turned this
	// plugin's context menu off still gets a preview that cannot be edited —
	// the two are unrelated questions, and answering them in the other order
	// would make immutability a feature you can accidentally switch off.
	if (isReadOnlyPreviewTarget(trigger.targetEl)) {
		stripEditingItems(menu);
		injectedMenus.add(menu);
		menu.onHide(() => injectedMenus.delete(menu));
		// No items of our own either: the fold-marker and cut/delete-section
		// builders write through `context.editor`, which in a preview is the
		// preview's own editor. The block-callout resolver reaches inside one
		// regardless of `view` (see resolve.ts's widget path), so this is a
		// real path, not a hypothetical one.
		return;
	}

	if (!plugin.settings.contextMenu.enabled) return;

	const context = resolveContext(plugin, trigger);
	if (!context) return;

	injectedMenus.add(menu);
	menu.onHide(() => injectedMenus.delete(menu));
	addItems(plugin, menu, context);
}

function capturePointerContext(event: MouseEvent): PointerContext | null {
	// Obsidian's `instanceOf`, never `instanceof`: a pop-out window has its own
	// Element and Node, and `instanceof` against this window's constructors
	// missed its nodes now and then — the pointer then had no target, and the
	// menu opened without this plugin's items. `instanceOf` also asks the node's
	// own window. Every Node has it; a Window or a bare EventTarget does not.
	const { target } = event;
	const node = target && "instanceOf" in target ? (target as Node) : null;
	const targetEl = node?.instanceOf(Element) ? node : (node?.parentElement ?? null);
	if (!targetEl) return null;

	return {
		targetEl,
		clientX: event.clientX,
		clientY: event.clientY,
		timestamp: Date.now(),
		ownerDocument: targetEl.ownerDocument,
	};
}

function getRecentTriggerForView(trigger: PointerContext | null, view: MarkdownView): PointerContext | null {
	if (!trigger) return null;
	if (Date.now() - trigger.timestamp > MENU_TRIGGER_MAX_AGE_MS) return null;
	if (!view.containerEl.contains(trigger.targetEl)) return null;
	return trigger;
}

function getMatchingRecentTrigger(
	trigger: PointerContext | null,
	position: MenuPositionDef,
	doc?: Document,
): PointerContext | null {
	if (!trigger) return null;
	if (Date.now() - trigger.timestamp > MENU_TRIGGER_MAX_AGE_MS) return null;
	if (doc && trigger.ownerDocument !== doc) return null;
	if (
		Math.abs(trigger.clientX - position.x) > MENU_TRIGGER_POSITION_TOLERANCE_PX ||
		Math.abs(trigger.clientY - position.y) > MENU_TRIGGER_POSITION_TOLERANCE_PX
	) {
		return null;
	}
	return trigger;
}
