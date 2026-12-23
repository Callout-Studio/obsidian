/**
 * tests/editorFormValues.test.ts — small details of the callout editor's form
 * that follow Obsidian (findings S5-V2, S5-V3, S5-15 and S5-07).
 *
 * - The four rows that describe the callout share one Obsidian settings box
 *   (`SettingGroup`), and the preview below is set off by a gap, not a line.
 * - The preview's title is an Obsidian heading above its box, and Picture is
 *   an Obsidian group like the icon adjustments (`iconAdjustGroup.test.ts`).
 * - A built-in callout's name cannot change (Obsidian declares it), so the
 *   editor shows it inside a disabled, field-shaped box (not bare text pinned
 *   to the row's edge).
 * - While a save runs, Save keeps its words and its size and shows Obsidian's
 *   own spinner (`mod-loading`), instead of turning into "Saving…".
 *
 * All of it is read off the open window (tests/support/editorWindow.ts), except
 * the busy Save button, which is asked of the one method that paints it.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { App } from "obsidian";
import { PREVIEW_PLACEHOLDER_ID } from "../src/constants";
import { t } from "../src/i18n";
import { CalloutRegistry } from "../src/manager/CalloutRegistry";
import { CalloutEditor } from "../src/settings/CalloutEditor";
import type { CalloutEditorPlugin } from "../src/settings/editor/types";
import { LiveCalloutPreview } from "../src/settings/LiveCalloutPreview";
import { openEditor } from "./support/editorWindow";
import { readRepoFile } from "./support/sourceScan";

describe("a built-in callout's name", () => {
	it("is a disabled text field box, not bare text at the row's end", () => {
		const h = openEditor({ edit: "note" });
		const row = h.row(t("editor.displayName"));
		const field = row.querySelector("input")! as unknown as { value: string; disabled: boolean };
		assert.equal(field.value, "Note");
		assert.equal(field.disabled, true);
		assert.ok(row.querySelector(".setting-item-control")!.hasClass("cs-fixed-name"));
		assert.equal(row.querySelector(".setting-item-value"), null);
	});
});

describe("the form box (S5-15)", () => {
	const styles = readRepoFile("styles.css");

	it("builds the four form rows into one SettingGroup without a heading", () => {
		const h = openEditor({ edit: "note" });
		const group = h.contentEl.querySelector(".setting-group")!;
		assert.ok(group.hasClass("cs-editor-group"));
		assert.equal(group.querySelector(".setting-item-heading"), null, "the form box has no heading");
		assert.deepEqual(
			group.querySelectorAll(".setting-item").map((row) => row.dataset.csName),
			[t("editor.displayName"), t("editor.calloutIds"), t("editor.colors"), t("editor.icon")],
		);
	});

	it("sets the panel off by a gap, not by a line", () => {
		// `?.[1] ?? ""`: the declarations inside the braces, or "" when the rule is
		// missing (which the first assertion then reports).
		const body = /\.callout-studio-editor \.callout-studio-preview-panel \{([^}]*)\}/.exec(styles)?.[1] ?? "";
		assert.match(body, /margin-top: var\(--size-4-6\)/, "the panel starts 24px below the box");
		assert.doesNotMatch(body, /border-top/);
	});
});

describe("the panel beside the form (S5-07)", () => {
	it("titles the live preview with an Obsidian heading above its box", () => {
		const h = openEditor({ edit: "note" });
		const heading = h.contentEl.querySelector(".callout-studio-preview-col")!.firstElementChild!;
		assert.ok(heading.hasClass("setting-item-heading"));
		assert.equal(heading.dataset.csName, t("editor.livePreview"));
		assert.equal(h.contentEl.querySelector(".callout-studio-preview-header"), null, "no grey strip in the box");
	});

	it("builds the Picture group as an Obsidian group, like the adjustments", () => {
		const h = openEditor({ edit: "note" });
		const groups = h.boxes();
		assert.equal(groups.length, 4, "heading, inline, block and picture");
		assert.ok(groups.every((group) => group.hasClass("cs-editor-group")));
		assert.equal(groups.at(-1)!.querySelector(".setting-item-name")!.textContent, t("editor.picture"));
	});
});

describe("Save while a save runs", () => {
	/** An editor for the built-in Note, with only what `updateSaveState` reads. */
	function editorWithSaveButton(busy: boolean) {
		const registry = new CalloutRegistry();
		registry.load(null);
		const plugin = {
			app: {} as App,
			registry,
			settings: registry.settings,
		} as unknown as CalloutEditorPlugin;
		const editor = new CalloutEditor(plugin, registry.get("note"));
		const saveBtn = createEl("button");
		// `as unknown as` lets the test reach private fields; the editor's own
		// code is unchanged.
		Object.assign(editor as unknown as Record<string, unknown>, {
			saveBtn,
			saveSession: { busy },
			hasStateChanges: () => true,
			isStateValid: () => true,
		});
		(editor as unknown as { updateSaveState(): void }).updateSaveState();
		return saveBtn;
	}

	it("shows Obsidian's spinner and keeps its words while busy", () => {
		const saveBtn = editorWithSaveButton(true);
		assert.ok(saveBtn.hasClass("mod-loading"));
		assert.equal(saveBtn.getAttribute("aria-busy"), "true");
		assert.equal(saveBtn.disabled, true, "a second press cannot start a second save");
		assert.equal(saveBtn.textContent, t("editor.saveChanges"), 'not "Saving…"');
	});

	it("drops the spinner once the save is done", () => {
		const saveBtn = editorWithSaveButton(false);
		assert.equal(saveBtn.hasClass("mod-loading"), false);
		assert.equal(saveBtn.getAttribute("aria-busy"), "false");
		assert.equal(saveBtn.disabled, false);
		assert.equal(saveBtn.textContent, t("editor.saveChanges"));
	});
});

describe("the preview's inline sample", () => {
	it("writes the name as it is, even with $ patterns in it", (test) => {
		const texts: string[] = [];
		test.mock.method(LiveCalloutPreview.prototype, "setText", (text: string) => void texts.push(text));
		const name = "Price $& $$ $` $'";
		openEditor().name(name);
		// Under the placeholder id: the draft is previewed in the pane alone.
		assert.ok(texts.at(-1)?.includes(`[!${PREVIEW_PLACEHOLDER_ID}]{${name}}`), texts.at(-1));
	});
});
