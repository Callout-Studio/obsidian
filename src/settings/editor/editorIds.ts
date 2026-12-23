/**
 * settings/editor/editorIds.ts — may this callout have these IDs?
 *
 * The rules themselves are in CalloutEditorValidation.ts and idMoves.ts. This
 * holds the one thing they are asked about besides the form, the IDs the user
 * chose to move here from another callout, and turns the answers into what the
 * window says.
 */
import { t } from "../../i18n";
import { activeThemeName } from "../../manager/theme/customCssApi";
import { patternMatches } from "../../manager/theme/themeClaimLookup";
import type { PatternOp } from "../../manager/theme/themeCalloutScan";
import type { CalloutDefinition } from "../../types";
import { renderInlineLinkHint } from "../../ui/inlineLinkHint";
import { wide, type TagMessage, type TagRefusal } from "../../ui/TagInput";
import { calloutIdentity, obsidianCalloutAttrId } from "../../utils/calloutId";
import { canUseCalloutId, findAttrIdCollision, isStateValid } from "./CalloutEditorValidation";
import { idOwnership, type IdMove } from "./idMoves";
import type { EditorRowHost } from "./types";

export class EditorIds {
	/**
	 * Ids this callout takes from other callouts on Save — the user chose
	 * "move it here" — keyed by identity. Validation treats them as free; an
	 * entry goes as soon as its id leaves the field. See ./idMoves.
	 */
	private readonly moving = new Map<string, IdMove>();

	constructor(
		private readonly host: Pick<EditorRowHost, "plugin" | "form" | "existingId">,
		private readonly isBuiltIn: boolean,
		private readonly createFromToken: boolean,
	) {}

	private get registry() {
		return this.host.plugin.registry;
	}

	/** Every ID in the form, the main one first (empty while there is none). */
	private all(): string[] {
		return [this.host.form.calloutId, ...this.host.form.aliases];
	}

	/**
	 * The registry as the checks below see it: an id this callout is taking
	 * from another on Save counts as free, since by then it will be.
	 */
	private lookups(): {
		getById: (id: string) => CalloutDefinition | undefined;
		findByAlias: (id: string) => CalloutDefinition | undefined;
		findAttrIdConflict: (id: string) => CalloutDefinition | undefined;
	} {
		const { registry } = this;
		const moved = (id: string): boolean => this.moving.has(calloutIdentity(id));
		return {
			getById: (id) => (moved(id) ? undefined : registry.getReal(id)),
			findByAlias: (id) => (moved(id) ? undefined : registry.findByAlias(id)),
			findAttrIdConflict: (id) =>
				moved(id) ? undefined : registry.findAttrIdConflict(id, this.host.existingId()),
		};
	}

	canUse(id: string, role: "primary" | "alias"): boolean {
		return canUseCalloutId({
			createFromToken: this.createFromToken,
			existingId: this.host.existingId(),
			id,
			role,
			...this.lookups(),
		});
	}

	/**
	 * The ID of another callout this one would collide with once Obsidian
	 * dasherizes it into `data-callout`, or null. Treated as a duplicate ID:
	 * it shows the inline warning AND blocks saving (via isStateValid), so the
	 * button state always agrees with the message under the ID field.
	 */
	clash(id: string): string | null {
		return findAttrIdCollision({
			existingId: this.host.existingId(),
			id,
			findAttrIdConflict: this.lookups().findAttrIdConflict,
		});
	}

	/** Is the form one that Save takes? Besides the IDs, a callout needs a name. */
	isFormValid(): boolean {
		const { displayName, calloutId, aliases } = this.host.form;
		return isStateValid({
			createFromToken: this.createFromToken,
			existingId: this.host.existingId(),
			isBuiltIn: this.isBuiltIn,
			displayName,
			calloutId,
			aliases,
			...this.lookups(),
		});
	}

	/** Why the IDs block Save, in one plain sentence, or null when they do not. */
	blockedReason(): string | null {
		if (!this.host.form.calloutId) return t("editor.idEmpty");
		for (const [index, id] of this.all().entries()) {
			const reason = this.refusal(id, index === 0 ? "primary" : "alias");
			if (reason) return reason;
		}
		return null;
	}

	/** Why `id` cannot be used in `role`, in one plain sentence, or null. */
	refusal(id: string, role: "primary" | "alias"): string | null {
		if (!this.canUse(id, role)) return t("editor.idConflict");
		const clash = this.clash(id);
		return clash ? t("editor.idDashConflict", { other: clash }) : null;
	}

	/**
	 * Why `id` cannot just be used here, naming the callout that has it; null
	 * when nothing does. When it may come here, the message carries the way:
	 * "move it here" records the move and calls `onMove`. See ./idMoves for what
	 * may move.
	 */
	takenMessage(id: string, onMove: () => void): TagRefusal | null {
		const owner = idOwnership(this.registry, id, this.host.existingId());
		switch (owner.kind) {
			case "free":
				return null;
			case "theme":
				return this.fromThemeMessage();
			case "stock":
				return wide(t("editor.idBuiltInStock", { id, name: owner.owner.displayName }));
			case "main":
				return wide(t("editor.idOwnedByMain", { id, name: owner.owner.displayName }));
			case "movable":
				return wide((el) => {
					const line = renderInlineLinkHint(el, {
						textKey: "editor.idOwnedBy",
						linkKey: "editor.idMoveHere",
						vars: { id, name: owner.owner.displayName },
						onClick: () => {
							this.moving.set(calloutIdentity(id), {
								id,
								from: owner.owner.id,
								removeRow: owner.removeRow,
							});
							onMove();
						},
					});
					// Pressing it must not blur the field first: a blur commits the
					// typed id again, and the message would be redrawn from under
					// the pointer before the click lands — as the + guards itself.
					line.querySelector("button")?.addEventListener("mousedown", (evt) => evt.preventDefault());
				});
		}
	}

	private fromThemeMessage(): TagRefusal {
		return wide(t("editor.idFromTheme", { theme: this.themeName() }));
	}

	private themeName(): string {
		return activeThemeName(this.host.plugin.app) ?? t("settings.themeCalloutsDefaultTheme");
	}

	/** Forget a move once its id has left the field again. */
	pruneMoves(): void {
		const present = new Set(this.all().map(calloutIdentity));
		for (const key of [...this.moving.keys()]) {
			if (!present.has(key)) this.moving.delete(key);
		}
	}

	/** The moves Save makes: those whose id is still in the field. */
	moves(): IdMove[] {
		this.pruneMoves();
		return [...this.moving.values()];
	}

	/** Save made the moves. */
	clearMoves(): void {
		this.moving.clear();
	}

	/**
	 * What to say under the IDs, for a form that has a main ID; null when there
	 * is nothing to say. `onMove` runs after the user chose to move it here.
	 */
	problem(onMove: () => void): TagRefusal | null {
		const { calloutId } = this.host.form;
		if (!this.canUse(calloutId, "primary")) {
			// Naming the *cause* matters here, because the two causes have
			// completely different answers. An ordinary duplicate is the user's
			// own callout and they can go and edit it. An id the active theme
			// supplies is one this plugin will never style, whoever creates it:
			// the row would land under *Callouts from your theme*, read-only,
			// which looks like the editor silently discarding the work. Saying
			// "already exists" there sends the user looking for a callout of
			// their own that is not there. An ordinary duplicate is named too,
			// and when the id may come here — the name of a new callout typed
			// over another's extra id — the message says how.
			if (this.themeSupplies(calloutId)) return this.fromThemeMessage();
			return this.takenMessage(calloutId, onMove) ?? t("editor.idExists");
		}

		// A fuzzy claim is a warning, never a block. `[data-callout*="col"]`
		// says the theme styles a *family*, and whether this plugin wins the
		// callout depends on a cascade no static read can settle — so the user
		// is told and left to decide, which is the opposite of the exact case
		// above.
		const pattern = this.themeFamily(calloutId);
		if (pattern) return wide(t("editor.idThemePattern", { pattern }));

		// Catches the paths that bypass the field's own `validate`: the main ID
		// comes straight from the display name (typing "My note" gives the ID
		// `my note` without adding a tag), and aliases loaded from data.json were
		// never validated at all. Both disable saving, so the reason has to be
		// visible.
		for (const id of this.all()) {
			const clash = this.clash(id);
			if (clash) return wide(t("editor.idDashConflict", { other: clash }));
		}
		return this.themeNamesMessage();
	}

	/**
	 * The theme draws some of the names. Typically a callout saved before its
	 * theme started naming one of them. Never a block — the other names still
	 * take this design — but it explains why `[!description]` in a note will not
	 * match the preview.
	 */
	private themeNamesMessage(): TagRefusal | null {
		const names = this.all();
		const themeNames = names.filter((id) => this.themeSupplies(id));
		if (themeNames.length === 0) return null;
		// A built-in's stock alias (`[!cite]` for Quote) is left to Obsidian
		// while the theme claims the built-in's id - the stylesheet's own
		// per-name answer, `registry.leavesBlockName` - so it does not keep this
		// design either, and saying "your other names" would include it.
		const existingId = this.host.existingId();
		const builtIn = this.isBuiltIn && existingId ? this.registry.get(existingId) : undefined;
		const obsidianNames = builtIn
			? names.filter((id) => !this.themeSupplies(id) && this.registry.leavesBlockName(builtIn, id))
			: [];
		const list = (ids: string[]): string => ids.map((id) => `[!${id}]`).join(", ");
		const vars = { theme: this.themeName(), names: list(themeNames) };
		return wide(
			obsidianNames.length > 0
				? t("editor.namesFromThemeAndObsidian", { ...vars, stock: list(obsidianNames) })
				: t("editor.namesFromTheme", vars),
		);
	}

	/** The note under the ids while some are moving here on Save. */
	movingNote(): TagMessage | null {
		const moves = this.moves();
		if (moves.length === 0) return null;
		const lines = moves.map((move) =>
			t("editor.idMoving", {
				id: move.id,
				name: this.registry.getReal(move.from)?.displayName ?? move.from,
			}),
		);
		lines.push(t("editor.idMovingNotes"));
		return (el) =>
			lines.forEach((line, index) => {
				if (index > 0) el.createEl("br");
				el.appendText(line);
			});
	}

	/**
	 * Does the active theme draw this exact id? See {@link problem}.
	 *
	 * The published claim, not the text scan: the scan also lists a name the
	 * theme keeps behind an option that is off, or names without changing
	 * anything (Catppuccin restates core's icons for every built-in). Neither
	 * is the theme's on the page - this plugin paints it - so telling the user
	 * the theme draws it would be wrong, and so would refusing an id for it.
	 */
	private themeSupplies(id: string): boolean {
		return this.registry.themeClaimsName(id);
	}

	/**
	 * The theme's family selector that would also catch `id`, as a readable
	 * `*=col` string, or null.
	 */
	private themeFamily(id: string): string | null {
		for (const { op, value } of this.host.plugin.cssInjector.themeCallouts().patternClaims()) {
			if (patternMatches(op as PatternOp, value, obsidianCalloutAttrId(id))) return `${op}=${value}`;
		}
		return null;
	}
}
