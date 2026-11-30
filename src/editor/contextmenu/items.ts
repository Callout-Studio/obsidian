/**
 * editor/contextmenu/items.ts — Config-driven right-click menu assembly.
 *
 * Each render role has a registry of item builders keyed by ContextMenuItemId.
 * addItems walks the user's per-role configuration (order + enabled flags from
 * settings.contextMenu.items) and invokes the matching builders. Item ids that
 * a role has no builder for are simply skipped, so the same config shape can
 * carry ids that only apply to some roles.
 */
import type { Editor, Menu } from "obsidian";
import type CalloutStudioPlugin from "../../main";
import type { CalloutRenderRole, ContextMenuItemId } from "../../types";
import { t } from "../../i18n";
import { CalloutEditor } from "../../settings/CalloutEditor";
import { openCalloutEditorFor } from "../../settings/openCalloutEditor";
import { blockCalloutEndLine } from "../calloutExtent";
import { resolveCalloutDef } from "../renderShared";
import { CALLOUT_FOLD_MARK_REGEX, type CalloutInfo, type ResolvedCalloutContext } from "./resolve";
import {
	copyHeadingSection,
	captureSectionTarget,
	cutHeadingSection,
	deleteHeadingSection,
	getHeadingSectionRange,
} from "./sectionOps";

const MENU_SECTION = "callout-studio";

type ItemBuilder = (plugin: CalloutStudioPlugin, menu: Menu, context: ResolvedCalloutContext) => void;

// ─── Shared item builders ────────────────────────────────────────────────────

const buildCreateOrEdit: ItemBuilder = (plugin, menu, context) => {
	// Use the renderer's resolution ladder so `[!a-b]` written for the known
	// callout `a b` edits that definition. A genuinely unknown token still
	// receives the fallback's appearance, but `unknown` keeps that borrowed
	// definition distinct: the action creates the token's own callout instead.
	const { def, unknown } = resolveCalloutDef(plugin.registry, context.id);
	if (!unknown && def) {
		menu.addItem((item) => {
			item.setTitle(t("contextMenu.editCallout"))
				.setIcon("pencil")
				.setSection(MENU_SECTION)
				.onClick(() => {
					void openCalloutEditorFor(plugin, def);
				});
		});
		return;
	}

	menu.addItem((item) => {
		item.setTitle(t("contextMenu.createCallout"))
			.setIcon("plus")
			.setSection(MENU_SECTION)
			.onClick(() => {
				void new CalloutEditor(plugin, undefined, {
					seedCalloutId: context.id,
					createFromToken: true,
				}).openAndWait();
			});
	});
};

const buildOpenSettings: ItemBuilder = (plugin, menu) => {
	menu.addItem((item) => {
		item.setTitle(t("contextMenu.openSettings"))
			.setIcon("settings")
			.setSection(MENU_SECTION)
			.onClick(() => openPluginSettings(plugin));
	});
};

// ─── Regular-callout item builders ───────────────────────────────────────────

const buildCopyMarkdown: ItemBuilder = (_plugin, menu, context) => {
	if (context.role !== "regular") return;
	const { editor, callout } = context;
	menu.addItem((item) => {
		item.setTitle(t("contextMenu.copyMarkdown"))
			.setIcon("clipboard-copy")
			.setSection(MENU_SECTION)
			.onClick(() => copyCalloutMarkdown(editor, callout));
	});
};

const buildRegularFoldDefaults: ItemBuilder = (_plugin, menu, context) => {
	if (context.role !== "regular") return;
	const { editor, callout } = context;
	const headerText = editor.getLine(callout.headerLine);
	const currentMark = (headerText.match(CALLOUT_FOLD_MARK_REGEX)?.[3] ?? "") as "" | "+" | "-";
	// Only the two states the callout is NOT in: "set it to what it already is"
	// does nothing, so that row is left out instead of being shown with a ✓.
	for (const option of foldOptions()) {
		if (option.mark === currentMark) continue;
		menu.addItem((item) => {
			item.setTitle(option.title)
				.setIcon(option.icon)
				.setSection(MENU_SECTION)
				.onClick(() => setRegularFoldMark(editor, callout, option.mark));
		});
	}
};

// ─── Heading-callout item builders ───────────────────────────────────────────

const buildCutSection: ItemBuilder = (plugin, menu, context) => {
	if (context.role !== "heading") return;
	const canDelete = captureSectionTarget(plugin.app, context.view, context.editor);
	menu.addItem((item) => {
		item.setTitle(t("contextMenu.cutSection"))
			.setIcon("scissors")
			.setSection(MENU_SECTION)
			.onClick(() => {
				if (!canDelete()) return;
				const range = getHeadingSectionRange(context.editor, context.headingLine, context.headingLevel);
				void cutHeadingSection(context.editor, range, canDelete);
			});
	});
};

const buildCopySection: ItemBuilder = (_plugin, menu, context) => {
	if (context.role !== "heading") return;
	menu.addItem((item) => {
		item.setTitle(t("contextMenu.copySection"))
			.setIcon("clipboard-copy")
			.setSection(MENU_SECTION)
			.onClick(() => {
				const range = getHeadingSectionRange(context.editor, context.headingLine, context.headingLevel);
				void copyHeadingSection(range);
			});
	});
};

const buildDeleteSection: ItemBuilder = (_plugin, menu, context) => {
	if (context.role !== "heading") return;
	menu.addItem((item) => {
		// Red, as every Delete in Obsidian's own menus is (`setWarning`).
		item.setTitle(t("contextMenu.deleteSection"))
			.setIcon("trash-2")
			.setWarning(true)
			.setSection(MENU_SECTION)
			.onClick(() => {
				const range = getHeadingSectionRange(context.editor, context.headingLine, context.headingLevel);
				deleteHeadingSection(context.editor, range);
			});
	});
};

// ─── Builder registry ────────────────────────────────────────────────────────

const BUILDERS: Record<CalloutRenderRole, Partial<Record<ContextMenuItemId, ItemBuilder>>> = {
	regular: {
		edit: buildCreateOrEdit,
		openSettings: buildOpenSettings,
		copyMarkdown: buildCopyMarkdown,
		foldDefaults: buildRegularFoldDefaults,
	},
	heading: {
		edit: buildCreateOrEdit,
		openSettings: buildOpenSettings,
		cutSection: buildCutSection,
		copySection: buildCopySection,
		deleteSection: buildDeleteSection,
	},
	inline: {
		edit: buildCreateOrEdit,
		openSettings: buildOpenSettings,
	},
};

// The items that change the note. Reading view shows them nowhere: it is not
// an editor, and these could not work there anyway. Every item writes through
// `context.editor`, which in reading view is the hidden editor of the editing
// mode — reading view shows and saves its own copy of the note. A write there
// never reached the file, yet stayed in that editor, so the next menu (and
// Copy Markdown) read a note that was not the one on disk.
const EDITS_NOTE: ReadonlySet<ContextMenuItemId> = new Set<ContextMenuItemId>([
	"foldDefaults",
	"cutSection",
	"deleteSection",
]);

// The builders to run for this context: the role's enabled items, in the
// user's saved order, less those this surface cannot carry out.
function buildersFor(plugin: CalloutStudioPlugin, context: ResolvedCalloutContext): ItemBuilder[] {
	const builders = BUILDERS[context.role];
	const reading = context.surface === "reading";
	const run: ItemBuilder[] = [];
	for (const { id, enabled } of plugin.settings.contextMenu.items[context.role]) {
		const build = builders[id];
		if (!enabled || !build || (reading && EDITS_NOTE.has(id))) continue;
		run.push(build);
	}
	return run;
}

/** Whether `addItems` would add anything for this context. */
export function hasItems(plugin: CalloutStudioPlugin, context: ResolvedCalloutContext): boolean {
	return buildersFor(plugin, context).length > 0;
}

/**
 * Add the configured, enabled menu items for the resolved context's role,
 * in the user's saved order — in reading view, only those that leave the
 * note as it is.
 */
export function addItems(plugin: CalloutStudioPlugin, menu: Menu, context: ResolvedCalloutContext): void {
	for (const build of buildersFor(plugin, context)) build(plugin, menu, context);
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function foldOptions(): Array<{
	mark: "" | "+" | "-";
	title: string;
	icon: string;
}> {
	return [
		{ mark: "-", title: t("contextMenu.setFoldClosed"), icon: "minus" },
		{ mark: "+", title: t("contextMenu.setFoldOpen"), icon: "plus" },
		{ mark: "", title: t("contextMenu.setFoldNone"), icon: "ban" },
	];
}

// The callout's own lines, by the block rule calloutExtent.ts shares with the
// sidebar and wrap/unwrap: from the header down to the first blank line or the
// first line quoted shallower than it. So a nested callout's copy stops where
// its parent's text resumes, instead of running on to the end of the quote.
function calloutMarkdown(editor: Editor, info: CalloutInfo): string {
	const end = blockCalloutEndLine(editor, info.headerLine, Math.max(1, info.quoteDepth));
	const lines: string[] = [];
	for (let line = info.headerLine; line <= end; line++) lines.push(editor.getLine(line));
	return lines.join("\n");
}

function copyCalloutMarkdown(editor: Editor, info: CalloutInfo): void {
	void navigator.clipboard.writeText(calloutMarkdown(editor, info));
}

function setRegularFoldMark(editor: Editor, info: CalloutInfo, mark: "" | "+" | "-"): void {
	const line = editor.getLine(info.headerLine);
	const nextLine = line.replace(
		CALLOUT_FOLD_MARK_REGEX,
		(_match, prefix: string, id: string) => `${prefix}[!${id}]${mark}`,
	);
	if (nextLine === line) return;
	editor.replaceRange(nextLine, { line: info.headerLine, ch: 0 }, { line: info.headerLine, ch: line.length });
}

function openPluginSettings(plugin: CalloutStudioPlugin): void {
	plugin.app.setting.open();
	plugin.app.setting.openTabById(plugin.manifest.id);
}
