/**
 * tests/support/editorWindow.ts — the callout editor, open on the fake DOM.
 *
 * The other editor suites build the editor without opening it and ask one
 * method. This one runs `onOpen` for real, so a test can type in the fields,
 * pick a color and press Save the way a person does, and read what the window
 * shows, what the preview is told to draw and what is saved.
 *
 * The two windows the editor opens over itself (the icon picker and the palette
 * editor) are answered by the test, through `answers`.
 */
import type { App } from "obsidian";
import { CalloutRegistry } from "../../src/manager/CalloutRegistry";
import { CalloutEditor } from "../../src/settings/CalloutEditor";
import { IconPicker } from "../../src/settings/iconpicker";
import { PaletteEditorModal, type PaletteEditorResult } from "../../src/settings/PaletteEditorModal";
import { LEAVE_NOTES, type NoteChoices } from "../../src/settings/editor/noteChanges";
import type { CalloutEditorOptions, CalloutEditorPlugin } from "../../src/settings/editor/types";
import type { CalloutDefinition, CalloutIcon, PluginData } from "../../src/types";
import { installFakeDom, type FakeElement } from "./fakeDom";
import { TestKeymap, TestScope } from "./fakeKeymap";
import { createdSliders, createdToggles } from "./obsidianStub";

const fakeDom = installFakeDom();
// The colors of a palette row are read for the current mode, and an ID with
// marks of its own is looked up through `CSS.escape`.
(globalThis as Record<string, unknown>).CSS ??= { escape: (text: string) => text.replace(/["\\]/g, "\\$&") };

export interface EditorWindowInput {
	/** The saved settings the registry loads. */
	data?: Partial<PluginData> | null;
	/** The callout to edit; left out for a new one. */
	edit?: string;
	options?: CalloutEditorOptions;
	/** The IDs the theme's text names. */
	themeIds?: string[];
	/** The IDs the theme really draws. */
	themeClaims?: string[];
}

/** What the windows over the editor answer, and what they were asked. */
export interface EditorAnswers {
	icon: CalloutIcon | null;
	/** `use` presses "use the palette that has these colors" instead of naming one. */
	palette: PaletteEditorResult | { use: string } | null;
	notes: NoteChoices | null;
	asked: Array<{ window: "icon" | "palette"; with: unknown }>;
}

/** Everything a queued microtask or a finished save still has to do. */
export async function settle(): Promise<void> {
	for (let i = 0; i < 20; i++) await Promise.resolve();
	await new Promise((resolve) => setImmediate(resolve));
	fakeDom.window.flushFrames();
}

export function openEditor(input: EditorWindowInput = {}) {
	fakeDom.light();
	createdSliders.length = 0;
	createdToggles.length = 0;
	const registry = new CalloutRegistry();
	registry.load(input.data ?? null);
	if (input.themeClaims) registry.setThemeOwnedIds(new Set(input.themeClaims));

	/** Every draft the preview was told to draw, the newest last. */
	const drafts: Array<{ definition: CalloutDefinition | null; rest: unknown[] }> = [];
	const setPreview = registry.setPreviewDefinition.bind(registry);
	registry.setPreviewDefinition = (...args: Parameters<typeof setPreview>) => {
		const [definition, ...rest] = args;
		drafts.push({ definition, rest });
		setPreview(...args);
	};

	const app = {
		keymap: new TestKeymap(),
		scope: new TestScope(),
		customCss: { theme: "Fixture" },
		vault: { getMarkdownFiles: () => [], on: () => ({}), offref: () => {} },
		workspace: { iterateAllLeaves: () => {}, getLeavesOfType: () => [] },
	} as unknown as App;
	let settingsWrites = 0;
	/** What the editor asked of the stylesheet, in order. */
	const painted: string[] = [];
	const plugin = {
		app,
		registry,
		settings: registry.settings,
		settingsEditOpen: false,
		settingsWriter: { isFrozen: false, isDestroyed: false, matchesLastWrite: () => true },
		saveSettings: () => {
			settingsWrites++;
			return Promise.resolve();
		},
		refreshCallouts: () => {},
		refreshRenderModes: () => {},
		ensureIconArtwork: () => Promise.resolve(),
		hasIconFetchFailed: () => false,
		icons: { packs: {}, deleteLibrary: () => Promise.resolve() },
		customCommands: { migrateCalloutId: () => {} },
		cssInjector: {
			repaintPreview: () => void painted.push("repaintPreview"),
			releasePreview: () => void painted.push("releasePreview"),
			themeCallouts: () => ({ themeDefinedIds: () => new Set(input.themeIds), patternClaims: () => [] }),
		},
	} as unknown as CalloutEditorPlugin;

	const answers: EditorAnswers = { icon: null, palette: null, notes: LEAVE_NOTES, asked: [] };
	// The windows the editor opens over itself, answered in their place. Set on
	// the class, since the editor makes its own instance.
	Object.assign(IconPicker.prototype, {
		openAndWait(this: { currentIcon: unknown }) {
			answers.asked.push({ window: "icon", with: structuredClone(this.currentIcon) });
			return Promise.resolve(answers.icon);
		},
	});
	Object.assign(PaletteEditorModal.prototype, {
		openAndWait(this: { name: string; colors: unknown; onUseExisting: ((id: string) => void) | null }) {
			answers.asked.push({ window: "palette", with: structuredClone({ name: this.name, colors: this.colors }) });
			const answer = answers.palette;
			if (answer && "use" in answer) {
				this.onUseExisting?.(answer.use);
				return Promise.resolve(null);
			}
			return Promise.resolve(answer);
		},
	});

	const existing = input.edit === undefined ? undefined : registry.get(input.edit);
	const editor = new CalloutEditor(plugin, existing, input.options);
	const containerEl = fakeDom.document.body.createDiv({ cls: "modal-container" });
	const modalEl = containerEl.createDiv({ cls: "modal" });
	const titleEl = modalEl.createDiv({ cls: "modal-header" }).createDiv({ cls: "modal-title" });
	const contentEl = modalEl.createDiv({ cls: "modal-content" });
	Object.assign(editor, {
		app,
		scope: app.scope,
		containerEl,
		modalEl,
		titleEl,
		contentEl,
		setTitle: (title: string) => {
			titleEl.setText(title);
			return editor;
		},
		close: () => {
			editor.onClose();
			containerEl.remove();
		},
		askNoteChanges: () => Promise.resolve(answers.notes),
	});
	let result: CalloutDefinition | null | undefined;
	// `Modal.open` of Obsidian calls `onOpen`; the test stub's modal has none.
	void new Promise<CalloutDefinition | null>((resolve) => {
		Object.assign(editor, { resolve });
		// The embedded note editor is Obsidian's own; without it the preview
		// falls back to a static drawing, and says so in the console.
		const { warn } = console;
		console.warn = () => {};
		try {
			editor.onOpen();
		} finally {
			console.warn = warn;
		}
	}).then((saved) => {
		result = saved;
	});

	const one = (selector: string, root: FakeElement = modalEl): FakeElement => {
		const el = root.querySelector(selector);
		if (!el) throw new Error(`the editor shows no ${selector}`);
		return el;
	};
	const rows = (): FakeElement[] => one(".setting-items", contentEl).querySelectorAll(".setting-item");
	const row = (name: string): FakeElement => {
		const found = contentEl.querySelectorAll(".setting-item").find((el) => el.dataset.csName === name);
		if (!found) throw new Error(`the editor has no row called ${name}`);
		return found;
	};
	/** The boxes beside the preview: heading, inline, block, then the picture's. */
	const boxes = (): FakeElement[] =>
		one(".callout-studio-adjust-col").children.filter((el) => el.hasClass("setting-group"));
	const type = (inputEl: FakeElement, value: string): void => {
		(inputEl as unknown as { value: string }).value = value;
		inputEl.fire("input", { type: "input", target: inputEl });
	};
	const key = (name: string) => ({
		type: "keydown",
		key: name,
		isComposing: false,
		preventDefault: () => {},
		stopPropagation: () => {},
	});
	const press = { type: "click", preventDefault: () => {}, stopPropagation: () => {} };

	return {
		registry,
		plugin,
		editor,
		answers,
		titleEl,
		contentEl,
		modalEl,
		rows,
		boxes,
		row,
		sliders: createdSliders,
		toggles: createdToggles,
		settingsWrites: () => settingsWrites,
		drafts,
		painted,
		/** The draft on screen now. */
		draft: () => drafts.at(-1)?.definition ?? null,
		/** Type in the Display name field. */
		name: (value: string) => type(one(".cs-text-control", rows()[0]), value),
		nameValue: () => (one(".cs-text-control", rows()[0]) as unknown as { value: string }).value,
		/** Type in the Callout IDs field without taking it. */
		typeId: (value: string) => type(one(".cs-tag-input-field"), value),
		/** Type an ID and press Enter. */
		addId: (value: string) => {
			const field = one(".cs-tag-input-field");
			type(field, value);
			field.fire("keydown", key("Enter"));
		},
		removeId: (id: string) => one(`[data-tag="${id}"] .cs-tag-chip-remove`).fire("click", press),
		/** The ID pills, the locked one marked. */
		ids: () =>
			modalEl
				.querySelectorAll(".cs-tag-chip")
				.map((el) => `${el.hasClass("is-pinned") ? "*" : ""}${el.dataset.tag}`),
		/** Under the IDs: the problem, then the note. */
		idMessage: (): [string, string] => [
			one(".cs-tag-message").textContent,
			one(".cs-tag-note").firstElementChild!.textContent,
		],
		/** Press the ↺ of a row, if it shows. */
		revert: (name: string) => {
			const button = row(name).querySelector(".clickable-icon");
			if (!button || button.hasClass("cs-hidden")) return false;
			button.fire("click", press);
			return true;
		},
		canRevert: (name: string) => {
			const button = row(name).querySelector(".clickable-icon");
			return button !== null && !button.hasClass("cs-hidden");
		},
		pickIcon: async (icon: CalloutIcon | null) => {
			answers.icon = icon;
			one(".cs-icon-tile").fire("click", press);
			await settle();
		},
		removeIcon: () => one(".cs-icon-tile-clear").fire("click", press),
		/** The color field's words. */
		color: () => one(".cs-palette-combobox .cs-dropdown-field-label").textContent,
		openColors: () => one(".cs-palette-combobox .cs-dropdown-field").fire("click", press),
		colorRow: (label: string): FakeElement => {
			const found = modalEl.querySelectorAll(".cs-combobox-option").find((el) => el.textContent === label);
			if (!found) throw new Error(`the color list has no ${label}`);
			return found;
		},
		button: (label: string): FakeElement => {
			const found = modalEl.querySelectorAll("button").find((el) => el.textContent === label);
			if (!found) throw new Error(`the editor has no button ${label}`);
			return found;
		},
		saveButton: () => one(".modal-button-container .mod-cta"),
		canSave: () => one(".modal-button-container .mod-cta").getAttribute("aria-disabled") === "false",
		save: async () => {
			one(".modal-button-container .mod-cta").fire("click", press);
			await settle();
		},
		cancel: async () => {
			one(".modal-button-container .mod-cancel").fire("click", press);
			await settle();
		},
		press,
		/** `undefined` while the window is open. */
		result: () => result,
	};
}

export type EditorWindow = ReturnType<typeof openEditor>;
