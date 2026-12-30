/**
 * settings/hotkeyLink.ts — A command's shortcuts: reading them, and jumping to
 * Obsidian's Hotkeys page, where they are set.
 *
 * Obsidian has no public API for either, so both go through its internals. They are
 * in every version the plugin supports, and `e2e/stories/hotkeys.e2e.ts` checks them
 * in the oldest and the newest. Should a later version drop one, a shortcut that
 * cannot be read shows as unassigned, and a page that cannot be opened says so.
 */
import { Platform } from "obsidian";
import type { App } from "obsidian";
import { t } from "../i18n";
import type { StoredHotkey } from "../types";
import { showNotice } from "../ui/mascot/mascotNotices";

/** How Obsidian keys a plugin command: the plugin's id, then the short id. */
export function fullCommandId(pluginId: string, shortId: string): string {
	return `${pluginId}:${shortId}`;
}

/**
 * Obsidian's own formatting tables, reproduced.
 *
 * Its helper, `printHotkeyForCommand`, prints only the first shortcut of a command,
 * and a command can have several. So they are formatted here, and have to look
 * exactly as they do on the Hotkeys page.
 */
const MODIFIER_ORDER = ["Mod", "Ctrl", "Meta", "Alt", "Shift"] as const;

/**
 * `Mod` is ⌘ on macOS and Ctrl everywhere else — that is the whole point of it.
 *
 * Keyed by the union rather than by `string`, so declaring a modifier in the
 * order above without a glyph for it is a compile error.
 */
const MODIFIER_GLYPHS: Record<(typeof MODIFIER_ORDER)[number], string> = Platform.isMacOS
	? { Mod: "⌘", Ctrl: "⌃", Meta: "⌘", Alt: "⌥", Shift: "⇧" }
	: { Mod: "Ctrl", Ctrl: "Ctrl", Meta: "Win", Alt: "Alt", Shift: "Shift" };

/** Keys whose name is not what should be drawn. */
const SPECIAL_KEY_LABELS: Record<string, string> = {
	ArrowLeft: "←",
	ArrowRight: "→",
	ArrowUp: "↑",
	ArrowDown: "↓",
	" ": "Space",
};

/** macOS stacks the glyphs; every other platform spells the chord out. */
const MODIFIER_JOINER = Platform.isMacOS ? " " : " + ";

/**
 * Every shortcut the user gave a command, formatted as the Hotkeys page formats it;
 * empty when there is none. The plugin's commands come without default shortcuts, so
 * the user's own are all there is.
 */
export function hotkeysForCommand(app: App, commandId: string): string[] {
	const bindings = app.hotkeyManager?.getHotkeys?.(commandId) ?? [];
	return bindings.map(formatHotkey);
}

function formatHotkey({ modifiers, code, key }: StoredHotkey): string {
	// In Obsidian's order, not the order they happen to be stored in.
	const held = MODIFIER_ORDER.filter((modifier) => modifiers?.includes(modifier));
	const pressed = labelForKey(code ? stripKeyPrefix(code) : (key ?? ""));
	return [...held.map((modifier) => MODIFIER_GLYPHS[modifier]), pressed].join(MODIFIER_JOINER);
}

/**
 * `"KeyJ"` → `"J"`. The length test is Obsidian's own and is what keeps
 * `"Keypad…"`-style codes intact rather than shortening them to one letter.
 */
function stripKeyPrefix(code: string): string {
	return code.startsWith("Key") && code.length === 4 ? code.charAt(3) : code;
}

function labelForKey(key: string): string {
	const special = SPECIAL_KEY_LABELS[key];
	if (special !== undefined) return special;
	// "PageUp" → "Page Up", "a" → "A".
	const spaced = key.replace(/([A-Z])/g, " $1").trim();
	return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** Open Obsidian's Hotkeys page with its search box already filled in. */
export function openHotkeySettings(app: App, query: string): void {
	try {
		app.setting.open();
		app.setting.openTabById("hotkeys")?.setQuery?.(query);
	} catch {
		showNotice("problem", t("notice.openHotkeysFailed"));
	}
}
