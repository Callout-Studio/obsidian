/**
 * settings/CalloutEditor.ts — the window for creating and editing a callout.
 *
 * It holds the form ({@link EditorForm}), puts the rows in the window, and owns
 * what belongs to the window as a whole: the live preview, whether there is
 * something to save, Save itself, and closing. Each row is in a file of its own
 * in `editor/`, writes into the form and calls `formChanged`.
 */
import { Modal, SettingGroup } from "obsidian";
import { t } from "../i18n";
import type { CalloutDefinition } from "../types";
import { setButtonBusy } from "../ui/busyButton";
import { showNotice } from "../ui/mascot/mascotNotices";
import { cancelFrame, requestFrameFor, type FrameHandle } from "../utils/elementFrame";
import { addAdjustColumn } from "./editor/adjustColumn";
import { askNoteChanges } from "./editor/askNoteChanges";
import { performCalloutEditorSave } from "./editor/CalloutEditorSave";
import {
	buildStateSnapshot,
	isOverwritingAutoFallbackRow,
	shouldSaveNewTokenCalloutAsFallback,
} from "./editor/CalloutEditorValidation";
import { ColorRow } from "./editor/colorRow";
import {
	colorsOf,
	createEditorForm,
	draftDefinition,
	linkIdToName,
	sampleText,
	saveStateOf,
	styleStateOf,
	type CalloutEditorSaveState,
	type EditorForm,
} from "./editor/editorForm";
import { EditorIds } from "./editor/editorIds";
import { EditorSaveSession } from "./editor/EditorSaveSession";
import { IconRow } from "./editor/iconRow";
import type { IdMove } from "./editor/idMoves";
import { NameAndIdRows } from "./editor/nameAndIdRows";
import type { NoteChoices } from "./editor/noteChanges";
import { recoverEditorSaving } from "./editor/recoverEditorSaving";
import type { CalloutEditorOptions, CalloutEditorPlugin, EditorRowHost } from "./editor/types";
import { LiveCalloutPreview } from "./LiveCalloutPreview";
import { autofocusOnDesktop } from "./modalAutofocus";
import { addCancelButton, applyModalChrome, removeModalChrome } from "./modalChrome";
import { renderSaveStatusBanner } from "./saveStatusBanner";

export class CalloutEditor extends Modal {
	private readonly plugin: CalloutEditorPlugin;
	private existingId: string | null;
	private readonly isBuiltIn: boolean;
	/**
	 * Governs how the result is SAVED, not how the form is seeded — every
	 * create-new flow seeds from the fallback callout alike. What this decides:
	 * whether an untouched new callout saves as `source: "fallback"`, whether it
	 * may overwrite a discovery-created row of the same id, and whether a display
	 * name is required.
	 */
	private readonly createFromToken: boolean;
	/**
	 * The definition the form was filled from — the callout being edited, or the
	 * fallback callout for a new one; undefined only if the registry held no
	 * fallback at all. Kept so the preview and Save can tell a value the user
	 * chose from one the form inherited or derived — the form itself cannot
	 * answer that, since both look like a real color.
	 */
	private readonly baselineDef: CalloutDefinition | undefined;
	/** Everything the user can change here. */
	private readonly form: EditorForm;
	/** What the rows of the window work with. */
	private readonly host: EditorRowHost;
	private readonly ids: EditorIds;
	private resolve: ((result: CalloutDefinition | null) => void) | null = null;

	private nameAndIds: NameAndIdRows | null = null;
	private colorRow: ColorRow | null = null;
	private preview: LiveCalloutPreview | null = null;
	/** Asked of the editor's own window — see utils/elementFrame.ts. */
	private updatePreviewFrame: FrameHandle | null = null;
	private saveBtn: HTMLButtonElement | null = null;
	private isSaveActionEnabled = false;
	private readonly saveSession = new EditorSaveSession();
	private releaseSaveStatus: (() => void) | null = null;
	private editorOpen = false;
	/** The form and its look as they were when the window opened. */
	private initialState = "";
	private initialStyle = "";

	constructor(plugin: CalloutEditorPlugin, existing?: CalloutDefinition, options?: CalloutEditorOptions) {
		super(plugin.app);
		this.plugin = plugin;
		this.existingId = existing?.id ?? null;
		this.isBuiltIn = existing?.builtIn ?? false;
		this.createFromToken = options?.createFromToken === true;
		this.baselineDef = existing ?? this.getFallbackBase();
		this.form = createEditorForm(existing, this.baselineDef, options);
		this.host = {
			plugin,
			form: this.form,
			builtInDefault:
				this.isBuiltIn && this.existingId ? plugin.registry.getBuiltInDefault(this.existingId) : undefined,
			existingId: () => this.existingId,
			formChanged: () => this.formChanged(),
			saveStateChanged: () => this.updateSaveState(),
		};
		this.ids = new EditorIds(this.host, this.isBuiltIn, this.createFromToken);
	}

	openAndWait(): Promise<CalloutDefinition | null> {
		return new Promise<CalloutDefinition | null>((resolve) => {
			this.resolve = resolve;
			super.open();
		});
	}

	onOpen(): void {
		this.editorOpen = true;
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass("callout-studio-editor");
		// Standard window shell; the extra class carries only this editor's
		// width and the panel measurements taken against it. `mod-lg` is
		// Obsidian's mark for a large form: on a phone it opens as a
		// full-height sheet with rounded top corners, as Obsidian's own large
		// forms do (it changes nothing on a computer or a tablet).
		this.modalEl.addClass("callout-studio-editor-modal", "mod-lg");
		const footerEl = applyModalChrome(this, { footer: true });

		// Hold incoming settings while this editor owns a draft.
		this.plugin.settingsEditOpen = true;
		this.releaseSaveStatus?.();
		this.releaseSaveStatus = renderSaveStatusBanner(this.plugin, contentEl, { retry: () => this.recoverSaving() });

		// Enforce the name↔ID invariant (the primary ID mirrors the display
		// name) before snapshotting, so legacy rows normalize without creating
		// phantom "unsaved changes".
		if (!this.isBuiltIn) linkIdToName(this.form);

		// Snapshot initial state for dirty-checking
		this.initialState = this.stateSnapshot();
		this.initialStyle = this.styleSnapshot();

		const editorTitle = this.existingId ? t("editor.editCallout") : t("editor.newCallout");
		this.setTitle(editorTitle);

		this.addRows(contentEl);
		this.addButtons(footerEl);

		// Set initial save button state
		this.updateSaveState();

		// Creating only, and last, on the finished window. Editing opens on a
		// filled-in form the user came to change some other part of, and the
		// question is whether this window is CREATING — not, as it once asked,
		// whether the name is editable. Desktop only: a phone or tablet is left
		// alone to be tapped. See modalAutofocus.
		if (!this.existingId) {
			autofocusOnDesktop(this.nameAndIds?.nameEl);
		}
	}

	private addRows(contentEl: HTMLElement): void {
		const { host } = this;
		// The four rows that describe the callout — Display name, Callout IDs,
		// Color and Icon — sit together in one box without a heading, the way an
		// Obsidian settings page opens with its general rows (`SettingGroup`;
		// finding S5-15). The preview and the adjustments follow below it.
		const general = new SettingGroup(contentEl);
		general.addClass("cs-editor-group");
		this.nameAndIds = new NameAndIdRows(host, this.ids, this.isBuiltIn, general.listEl);
		this.colorRow = new ColorRow(host, general.listEl, {
			isPaused: () => this.saveSession.busy,
			// Narrower than `formChanged`: pointing at a color is not an edit, so
			// it must leave "Save changes" alone.
			refresh: () => this.preview?.refresh(),
		});
		// Again, because the Color row finds the palette the saved colors belong
		// to: a row saved before `paletteId` existed gets its id here, and
		// without this every such callout would open claiming unsaved changes.
		this.initialState = this.stateSnapshot();

		// The column that depends on the icon is built after the row that picks it.
		let syncAdjust = (): void => undefined;
		const iconRow = new IconRow(host, general.listEl, () => syncAdjust());

		// Two columns: a live preview, and the adjustments beside it.
		const panel = contentEl.createDiv({ cls: "callout-studio-preview-panel" });
		this.preview = this.addPreview(panel.createDiv({ cls: "callout-studio-preview-col" }));
		syncAdjust = addAdjustColumn(host, panel.createDiv({ cls: "callout-studio-adjust-col" }), {
			onSlide: () => this.scheduleFormChanged(),
			onRecolor: () => iconRow.syncRevert(),
		});
	}

	private addPreview(previewCol: HTMLElement): LiveCalloutPreview {
		return new LiveCalloutPreview(this.app, previewCol, {
			title: t("editor.livePreview"),
			initialText: sampleText(this.form),
			// Push the in-progress edit into the registry's preview slot and
			// repaint, so colours and icons render live — in the preview pane
			// alone. The draft is a demo under the reserved placeholder id: no
			// note and no settings row uses that id, so they all go on showing
			// the saved callout until Save. It says whose draft it is, for
			// what a callout's look takes from its name rather than its
			// definition: an untouched built-in's theme colour
			// (registry.standInIdentity), and the rules a theme, a snippet or
			// Obsidian aims at that name, which the preview borrows
			// (manager/css/borrowedCalloutRules.ts).
			beforeRender: () => {
				this.plugin.registry.setPreviewDefinition(this.buildPreviewDefinition(), true, true, {
					savedId: this.existingId,
					id: this.form.calloutId.trim() || null,
				});
				// A step rewrites only the draft's own small sheet instead of
				// the whole stylesheet (see CSSInjector.repaintPreview). The
				// icon can change here, which is not CSS, so the preview pane is
				// swept for it.
				this.plugin.cssInjector.repaintPreview(previewCol);
			},
			onDestroy: () => {
				// The notes never showed the draft: only the pane's sheet goes.
				this.plugin.registry.setPreviewDefinition(null);
				this.plugin.cssInjector.releasePreview();
			},
		});
	}

	/** The window's pinned bottom bar. */
	private addButtons(barEl: HTMLElement): void {
		addCancelButton(barEl, t("editor.cancel"), () => this.close());
		this.saveBtn = barEl.createEl("button", {
			text: this.existingId ? t("editor.saveChanges") : t("editor.createCallout"),
			cls: "mod-cta",
		});
		this.saveBtn.addEventListener("click", () => {
			if (this.isSaveActionEnabled) void this.save();
			else this.showSaveBlockedNotice();
		});
	}

	/* ---- what changed ---- */

	private stateSnapshot(): string {
		return buildStateSnapshot(saveStateOf(this.form));
	}

	private styleSnapshot(): string {
		return buildStateSnapshot(styleStateOf(this.form));
	}

	private hasStateChanges(): boolean {
		return this.stateSnapshot() !== this.initialState;
	}

	private hasStyleChanges(): boolean {
		return this.styleSnapshot() !== this.initialStyle;
	}

	private formChanged(): void {
		this.updatePreview();
		this.updateSaveState();
	}

	/** Coalesce slider moves to one paint per animation frame. */
	private scheduleFormChanged(): void {
		if (this.updatePreviewFrame !== null) return;
		this.updatePreviewFrame = requestFrameFor(this.modalEl, () => {
			this.updatePreviewFrame = null;
			this.formChanged();
		});
	}

	private updatePreview(): void {
		if (!this.preview || this.saveSession.busy) return;
		// Keep the sample's titles tracking the display-name field.
		this.preview.setText(sampleText(this.form));
		this.preview.refresh();
	}

	/** The form, or the color the pointer is over, as the preview draws it. */
	private buildPreviewDefinition(): CalloutDefinition {
		const colors = this.colorRow?.hovered ?? colorsOf(this.form);
		return draftDefinition(this.form, colors, this.baselineDef, this.host.builtInDefault);
	}

	/* ---- saving ---- */

	private getFallbackBase(): CalloutDefinition | undefined {
		const fallbackId = this.plugin.settings.fallbackCalloutId || "note";
		return this.plugin.registry.get(fallbackId) ?? this.plugin.registry.get("note");
	}

	private shouldSaveNewTokenCalloutAsFallback(): boolean {
		return shouldSaveNewTokenCalloutAsFallback({
			createFromToken: this.createFromToken,
			existingId: this.existingId,
			hasStyleChanges: this.hasStyleChanges(),
			getById: (id) => this.plugin.registry.get(id),
			findByAlias: (id) => this.plugin.registry.findByAlias(id),
		});
	}

	/**
	 * When creating a callout for a token already present in a note, the
	 * background vault scan may have already auto-added an uncustomized
	 * `source: "fallback"` row for the same ID. That row is a placeholder
	 * mirroring the fallback style, not a real conflict, so allow the create
	 * flow to overwrite it instead of refusing the save.
	 */
	private isOverwritingAutoFallbackRow(): boolean {
		return isOverwritingAutoFallbackRow({
			createFromToken: this.createFromToken,
			existingId: this.existingId,
			id: this.form.calloutId,
			getById: (id) => this.plugin.registry.getReal(id),
			findByAlias: (id) => this.plugin.registry.findByAlias(id),
		});
	}

	private updateSaveState(): void {
		if (!this.saveBtn) return;
		const hasChanges = this.hasStateChanges();
		const isValid = this.ids.isFormValid();
		// For new callouts: enable if valid (no need for "changes" check)
		// For existing: enable if valid AND has changes
		const enabled = !this.saveSession.busy && (this.existingId ? hasChanges && isValid : isValid);
		this.isSaveActionEnabled = enabled;
		// While a save runs, the button keeps its words and its size and shows
		// Obsidian's own small spinner, instead of the old "Saving…" label
		// (finding S5-V3).
		setButtonBusy(this.saveBtn, this.saveSession.busy);
		this.saveBtn.textContent = t(this.existingId ? "editor.saveChanges" : "editor.createCallout");
		this.saveBtn.setAttribute("aria-disabled", enabled ? "false" : "true");
		this.saveBtn.toggleClass("cs-btn-disabled", !enabled);
	}

	private showSaveBlockedNotice(): void {
		const requireDisplayName = !this.createFromToken || this.existingId !== null;
		if (!this.existingId && requireDisplayName && !this.form.displayName.trim()) {
			showNotice("blocked", t("editor.nameRequired"));
			return;
		}
		if (this.existingId && !this.hasStateChanges()) {
			showNotice("upToDate", t("editor.noChangesToSave"));
			return;
		}
		const reason = this.ids.blockedReason();
		if (reason) showNotice("blocked", reason);
	}

	/** Look at everything again after a save that did not close the window. */
	private refresh(): void {
		this.nameAndIds?.updateWarning();
		this.formChanged();
	}

	private recoverSaving(): Promise<boolean> {
		return recoverEditorSaving(this.plugin, this.saveSession, {
			prepare: () => this.dropHoveredColor(),
			busyChanged: () => {
				if (this.editorOpen) this.updateSaveState();
				else this.plugin.settingsEditOpen = this.saveSession.busy;
			},
			finish: (recovered) => {
				if (recovered && this.existingId && !this.plugin.registry.getReal(this.existingId))
					this.existingId = null;
				if (this.editorOpen) this.refresh();
			},
		});
	}

	private dropHoveredColor(): void {
		if (this.colorRow) this.colorRow.hovered = null;
	}

	/**
	 * Count what the notes hold and, when Save would change any of it, ask —
	 * see ./editor/askNoteChanges. Null: back to the editor, nothing saved.
	 * An instance method so a test can answer in the window's place.
	 */
	private askNoteChanges(
		state: CalloutEditorSaveState,
		moves: readonly IdMove[],
		before: string,
	): Promise<NoteChoices | null> {
		return askNoteChanges({
			app: this.app,
			registry: this.plugin.registry,
			existingId: this.existingId,
			state,
			moves,
			// Counting can take a moment on a large vault. A form edited
			// meanwhile is the next Save's; a closed editor still asks, since
			// Save was pressed and closing never cancelled one.
			stillWanted: () => !this.editorOpen || this.stateSnapshot() === before,
		});
	}

	private async save(): Promise<void> {
		if (this.saveSession.busy) return;
		const before = this.stateSnapshot();
		// What is saved is the form as it stood when Save was pressed: the
		// question about the notes comes first, and an edit made while it is
		// counted belongs to the next Save.
		const state = saveStateOf(this.form);
		const hasStyleChanges = this.hasStyleChanges();
		const saveAsFallback = this.shouldSaveNewTokenCalloutAsFallback();
		const overwriteAutoFallback = this.isOverwritingAutoFallbackRow();
		// Only moves whose id is still in the field travel with the save.
		const moves = this.ids.moves();
		// Hover colours must never become committed data.
		this.dropHoveredColor();
		const def = await this.saveSession.run(
			this.plugin,
			async () => {
				const answer = await this.askNoteChanges(state, moves, before);
				if (!answer) return null;
				// The draft stays up through the save and is taken down with the
				// window (onDestroy). It stands on the reserved placeholder, never
				// on the callout being saved, and never reaches data.json
				// (toSaveData). Taken down here, the save's own pass would find no
				// preview and clear the pane's sheet, and the pane would show
				// Obsidian's default callout until the window closed.
				return performCalloutEditorSave({
					app: this.app,
					plugin: this.plugin,
					existingId: this.existingId,
					isBuiltIn: this.isBuiltIn,
					baselineDef: this.baselineDef,
					state,
					hasStyleChanges,
					saveAsFallback,
					overwriteAutoFallback,
					canUseCalloutId: (id, role) => this.ids.canUse(id, role),
					getFallbackBase: () => this.getFallbackBase(),
					noteChoices: answer,
					moves,
					onDefinitionApplied: (saved) => {
						this.existingId = saved.id;
					},
					onVaultChangesReady: (plan, definition) =>
						this.saveSession.applyVaultChanges(this.plugin, plan, definition),
				});
			},
			() => {
				if (this.editorOpen) this.updateSaveState();
				else this.plugin.settingsEditOpen = this.saveSession.busy;
			},
		);
		if (def) this.ids.clearMoves();
		if (!this.editorOpen) return;
		if (!def || this.stateSnapshot() !== before) {
			// Keep a failed save, or newer edits made during a save, available.
			this.refresh();
			return;
		}
		if (this.resolve) this.resolve(def);
		this.resolve = null;
		this.close();
	}

	onClose(): void {
		this.editorOpen = false;
		this.releaseSaveStatus?.();
		this.releaseSaveStatus = null;
		// Cancel queued paints before destroying the preview.
		this.updatePreviewFrame = cancelFrame(this.updatePreviewFrame);
		this.preview?.destroy();
		this.preview = null;
		this.colorRow?.destroy();
		this.colorRow = null;
		this.nameAndIds = null;
		if (this.resolve) {
			this.resolve(null);
			this.resolve = null;
		}
		this.contentEl.empty();
		// The button bar is a sibling of contentEl, so emptying that misses it.
		removeModalChrome(this);
		this.modalEl.removeClass("callout-studio-editor-modal", "mod-lg");
		// A pending save still owns its definition while it finishes note work.
		this.plugin.settingsEditOpen = this.saveSession.busy;
	}
}
