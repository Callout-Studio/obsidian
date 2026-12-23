/**
 * settings/editor/nameAndIdRows.ts — the editor's first two rows: Display name
 * and Callout IDs.
 *
 * They are one part because each writes into the other: the main ID follows the
 * name, and while there is no name yet, the name is written from the first ID.
 * A built-in's name and IDs are Obsidian's own, so there the two are apart.
 */
import { Setting } from "obsidian";
import type { TextComponent } from "obsidian";
import { t } from "../../i18n";
import type { CalloutDefinition } from "../../types";
import { setSettingError } from "../../ui/settingError";
import { TagInput, wide, type TagRefusal } from "../../ui/TagInput";
import { addBuiltInIdReset, builtInDefaultIds } from "./builtInIdReset";
import { idFromName, nameFromId } from "./editorForm";
import type { EditorIds } from "./editorIds";
import type { EditorRowHost } from "./types";

export class NameAndIdRows {
	/** The name field; a built-in has none that can be written in. */
	private nameInput: TextComponent | null = null;
	private readonly idsInput: TagInput;
	private syncIdsRevert: () => void = () => undefined;
	/** The last display name filled in from typing in the ID field. */
	private idDrivenName = "";
	/** An empty ID is an error only once there has been one. */
	private hasHadId: boolean;

	constructor(
		private readonly host: EditorRowHost,
		private readonly ids: EditorIds,
		private readonly isBuiltIn: boolean,
		listEl: HTMLElement,
	) {
		const { form } = host;
		this.hasHadId = form.calloutId.trim().length > 0 || form.aliases.length > 0;
		this.addNameRow(listEl);
		this.idsInput = this.addIdsRow(listEl);
		// Shows a problem the callout already has, without an empty-ID warning
		// before the user did anything.
		this.updateWarning();
	}

	/** The name field, for the window to put the cursor in. */
	get nameEl(): HTMLInputElement | undefined {
		return this.nameInput?.inputEl;
	}

	private addNameRow(listEl: HTMLElement): void {
		const { form } = this.host;
		const setting = new Setting(listEl)
			.setName(t("editor.displayName"))
			.setDesc(this.isBuiltIn ? t("editor.displayNameBuiltIn") : t("editor.displayNameDesc"));
		if (this.isBuiltIn) {
			// A built-in's name is fixed (Obsidian declares it), so it is shown
			// inside a field-shaped box that cannot be focused or clicked. It
			// is not stored in `nameInput`: nothing may ever edit it.
			// `cs-fixed-name` stops a double-click or drag selecting its text.
			setting.controlEl.addClass("cs-fixed-name");
			setting.addText((text) => {
				text.inputEl.addClass("cs-text-control");
				text.setValue(form.displayName).setDisabled(true);
			});
			return;
		}
		setting.addText((text) => {
			this.nameInput = text;
			text.inputEl.addClass("cs-text-control");
			text.setPlaceholder(t("editor.displayNamePlaceholder")).setValue(form.displayName);
			text.onChange((value) => this.onNameTyped(value));
		});
	}

	private onNameTyped(value: string): void {
		const { form } = this.host;
		form.displayName = value;
		// The pinned main ID mirrors the name; only that slot is replaced —
		// other IDs are never touched.
		const id = idFromName(value);
		if (id) {
			form.calloutId = id;
			this.hasHadId = true;
			this.idsInput.setPinnedTag(id);
		} else if (!value.trim()) {
			// Name fully cleared: drop the pinned slot (aliases stay).
			form.calloutId = "";
			this.idsInput.setPinnedTag(null);
		}
		// else: the name holds only characters the ID sanitizer strips (e.g.
		// emoji) — keep the current main ID rather than orphaning the row.
		form.aliases = this.unpinnedIds();
		this.changed();
	}

	private unpinnedIds(): string[] {
		const pinned = this.idsInput.getPinnedTag();
		return this.idsInput.getTags().filter((tag) => tag !== pinned);
	}

	private addIdsRow(listEl: HTMLElement): TagInput {
		const { form, builtInDefault } = this.host;
		const setting = new Setting(listEl)
			.setName(t("editor.calloutIds"))
			.setClass("cs-callout-ids-setting")
			.setDesc(
				createFragment((frag) => {
					// Render each newline-separated line of the description on
					// its own row (e.g. the "Press Enter…" hint sits below).
					t("editor.calloutIdsDesc")
						.split("\n")
						.forEach((line, i) => {
							if (i > 0) frag.createEl("br");
							frag.appendText(line);
						});
				}),
			);

		const input = new TagInput(setting.controlEl, {
			initialTags: [form.calloutId, ...form.aliases].filter(Boolean),
			initialPinnedTag: !this.isBuiltIn && form.calloutId ? form.calloutId : undefined,
			placeholder: t("editor.calloutIdsPlaceholder"),
			// A short error goes under the field, where Obsidian shows a rejected
			// value (`setErrorMessage`, finding S5-V1). A long one — a sentence that
			// names a callout or a theme — is marked `wide(...)` and goes under the
			// label with the notes, which are not problems, just worth knowing.
			noteEl: setting.descEl.createDiv(),
			showFieldError: (message) => setSettingError(setting, message),
			// A saved custom alias must stay removable on the next open. Only the
			// identifiers Obsidian itself ships are permanent.
			readonlyTags: builtInDefault ? builtInDefaultIds(builtInDefault) : undefined,
			onChange: (tags) => this.onIdsChanged(tags),
			onTagAdded: (tag) => this.onIdAdded(tag),
			onInput: (value) => this.onIdTyped(value),
			validate: (tag) => this.refusalOf(tag),
		});
		if (builtInDefault) this.addIdsRevert(setting, input, builtInDefault);
		return input;
	}

	private addIdsRevert(setting: Setting, tagInput: TagInput, defaultDef: CalloutDefinition): void {
		const { form } = this.host;
		this.syncIdsRevert = addBuiltInIdReset({
			setting,
			tagInput,
			defaultDef,
			read: () => form,
			write: (draft) => Object.assign(form, draft),
			onReset: () => this.changed(),
			validate: (id, role) => this.ids.refusal(id, role),
			onBlocked: (message) => tagInput.showExternalError(message),
		});
	}

	private onIdsChanged(tags: string[]): void {
		const { form } = this.host;
		if (tags.length > 0) this.hasHadId = true;
		if (this.isBuiltIn) {
			// Built-ins have no pinned tag; the readonly first tag is the main ID.
			form.calloutId = tags[0] ?? "";
			form.aliases = tags.slice(1);
		} else {
			// The pinned tag is the main ID; everything else is an alias. With no
			// pinned tag (name cleared) there is no main ID, and saving stays
			// blocked.
			form.calloutId = this.idsInput.getPinnedTag() ?? "";
			form.aliases = this.unpinnedIds();
		}
		this.changed();
		this.syncIdsRevert();
	}

	/**
	 * While there is no pinned main ID, the first ID the user adds becomes it —
	 * and fills in the display name when that is still empty.
	 */
	private onIdAdded(tag: string): void {
		const { form } = this.host;
		if (this.isBuiltIn || this.idsInput.getPinnedTag() !== null) return;
		if (!form.displayName.trim()) {
			form.displayName = nameFromId(tag);
			this.nameInput?.setValue(form.displayName);
		}
		this.idsInput.setPinnedTag(tag);
		form.calloutId = tag;
		form.aliases = this.unpinnedIds();
		this.changed();
	}

	/**
	 * While the callout has no main ID and no display name of its own, mirror
	 * what the user types in the ID field into the name, character by character.
	 * It stops the moment a main ID is pinned or the user writes a name.
	 */
	private onIdTyped(rawValue: string): void {
		const { form } = this.host;
		if (this.isBuiltIn || this.idsInput.getPinnedTag() !== null) return;
		// Only while the name is empty or still exactly what was last written
		// here — never clobber a name the user typed themselves.
		if (form.displayName !== "" && form.displayName !== this.idDrivenName) return;
		this.idDrivenName = nameFromId(idFromName(rawValue));
		form.displayName = this.idDrivenName;
		this.nameInput?.setValue(form.displayName);
		this.host.formChanged();
	}

	private refusalOf(tag: string): TagRefusal | null {
		// An ID added while there is no main one becomes it (see onIdAdded).
		const willBeMain = !this.isBuiltIn && this.idsInput.getPinnedTag() === null;
		const clash = this.ids.clash(tag);
		if (this.ids.canUse(tag, willBeMain ? "primary" : "alias") && !clash) return null;
		// Name the callout that has it — and offer to move it here when it can
		// come: the field then takes it with no further check.
		const taken = this.ids.takenMessage(tag, () => this.idsInput.addTagUnchecked(tag));
		if (taken) return taken;
		return clash ? wide(t("editor.idDashConflict", { other: clash })) : t("editor.idConflict");
	}

	private changed(): void {
		this.updateWarning();
		this.host.formChanged();
	}

	/** Say what is wrong with the IDs, or what Save will do with them. */
	updateWarning(): void {
		const { ids, idsInput } = this;
		ids.pruneMoves();
		if (!this.host.form.calloutId) {
			if (this.hasHadId) idsInput.showExternalError(t("editor.idEmpty"));
			else idsInput.clearExternalError();
			return;
		}
		this.hasHadId = true;

		const problem = ids.problem(() => this.changed());
		if (problem) {
			idsInput.showExternalError(problem);
			return;
		}
		const moving = ids.movingNote();
		if (moving) idsInput.showExternalNote(moving);
		else idsInput.clearExternalError();
	}
}
