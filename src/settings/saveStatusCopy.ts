/**
 * settings/saveStatusCopy.ts — what the saving banner says while saving is
 * paused, and in what order.
 *
 * Whoever reads this banner has usually just seen the word "missing" next to
 * their settings and assumed the worst. So every paused state reads the same
 * way, in short paragraphs rather than one long one: calm first (what is
 * safe), then what happened, then what to do. For a missing file the last two
 * are short enough to be one paragraph.
 *
 * Two rules keep the words honest:
 *
 * - **A comforting claim needs a fact behind it.** "Your callouts are still
 *   here" only when the writer holds a real setup (`hasRecoveryState`), never
 *   over a page of built-ins; "checks again every minute" only in the states the
 *   recheck timer covers (`rechecksWhilePaused`).
 * - **A sentence that names a button appears only with that button.** The
 *   guidance is chosen from the very answers the banner draws its buttons from
 *   ({@link PausedButtons}), and every "choose X" sentence is a key of its own,
 *   so the prose can never send the reader looking for a button that isn't
 *   there. `tests/saveStatusCopy.test.ts` checks this across every state.
 *
 * The one-off "Settings were not saved" failures are not paused states and keep
 * their single message; see `saveStatusBanner.ts`.
 */
import { t } from "../i18n";
import { rechecksWhilePaused } from "../manager/pausedRecheck";
import type { SettingsDiagnosis } from "../manager/settingsDiagnosis";
import { settingsSaveMessage } from "../manager/settingsSaveMessage";
import type { SettingsSaveReason } from "../manager/settingsSaveStatus";

/** Why an unreadable file cannot be used, in words; see manager/settingsDiagnosis.ts. */
const DIAGNOSES: Partial<Record<SettingsDiagnosis, string>> = {
	unavailable: "saveStatus.diagnosis.unavailable",
	empty: "saveStatus.diagnosis.empty",
	"merge-markers": "saveStatus.diagnosis.mergeMarkers",
	damaged: "saveStatus.diagnosis.damaged",
	combined: "saveStatus.diagnosis.combined",
	"invalid-entries": "saveStatus.diagnosis.invalidEntries",
};

/** The translation key describing a diagnosis, when there is one worth showing. */
export function diagnosisKey(diagnosis: SettingsDiagnosis | null): string | undefined {
	return diagnosis ? DIAGNOSES[diagnosis] : undefined;
}

/** The buttons the banner is drawing; the words may name only these. */
export interface PausedButtons {
	/** Missing-file restoration, by its label, or `null` when it isn't offered. */
	restore: "restore" | "create" | null;
	/** Retry, which reads Check again for a missing file. Never beside `restore`. */
	retry: boolean;
	/** Replace settings file. */
	replace: boolean;
	/** Discard recovery copy. */
	discard: boolean;
}

export interface PausedCopyInput {
	/** `status.reason`, the latest failure or else why saving paused. Decides what happened. */
	reason: SettingsSaveReason;
	/** `status.frozenReason`, the state that decides the buttons. Decides what to do. */
	frozenReason: SettingsSaveReason | null;
	/** The settings page, where a missing file can be restored, rather than the callout editor. */
	onSettingsPage: boolean;
	/** The setup on screen is the user's own rather than the built-ins (`hasRecoveryState`). */
	kept: boolean;
	/** A manual Check again has just found the file still missing. */
	stillMissing: boolean;
	/** Why an unreadable file cannot be used, once known. */
	diagnosis: SettingsDiagnosis | null;
	/** An action that says it is working is running; its progress replaces what happened and what to do. */
	busy: boolean;
	buttons: PausedButtons;
}

/** The paused banner's paragraphs, in reading order: two or three, never empty. */
export function pausedCopy(input: PausedCopyInput): string[] {
	// The calm paragraph stays while an action runs, so the card does not
	// collapse to one line and grow back when the action finishes.
	if (input.busy) return [calm(input), t("saveStatus.working")];
	const explanation = [whatHappened(input), whatToDo(input)].filter((text) => text.length > 0);
	return [calm(input), ...(input.frozenReason === "missing" ? [explanation.join(" ")] : explanation)];
}

/** Sentences are whole keys, joined into one paragraph. */
function sentences(...keys: (string | false | undefined)[]): string {
	return keys
		.filter((key): key is string => typeof key === "string")
		.map((key) => t(key))
		.join(" ");
}

function calm({ kept }: PausedCopyInput): string {
	return sentences("saveStatus.calm.opening", kept ? "saveStatus.calm.kept" : "saveStatus.calm.safe");
}

function whatHappened({ reason, stillMissing }: PausedCopyInput): string {
	switch (reason) {
		// After a check came back empty, say so: unchanged words would make the
		// button look as if it had done nothing.
		case "missing":
			return t(stillMissing ? "saveStatus.explain.stillMissing" : "saveStatus.explain.missing");
		case "unreadable":
			return t("saveStatus.explain.unreadable");
		case "recovery-read":
			return t("saveStatus.explain.recoveryRead");
		case "newer-version":
			return t("saveStatus.explain.newerVersion");
		// Its usual message names Try again, a button a paused banner may be
		// showing as Check again.
		case "changed":
			return t("saveStatus.explain.changed");
		// A failure while paused — a backup or a write that did not succeed
		// during a restore — is said plainly, as it is everywhere else.
		default:
			return settingsSaveMessage(reason);
	}
}

function whatToDo(input: PausedCopyInput): string {
	const { frozenReason, onSettingsPage, buttons } = input;
	const rechecks = rechecksWhilePaused(frozenReason);
	switch (frozenReason) {
		case "missing":
			// The editor cannot restore; the settings page can. Nor is a returning
			// file loaded while the editor is open, so nothing is promised there.
			if (!onSettingsPage) return t("saveStatus.recoverInSettings");
			if (buttons.restore === "restore") return t("saveStatus.guide.restore");
			if (buttons.restore === "create") return t("saveStatus.guide.create");
			return sentences(rechecks && "saveStatus.guide.rechecks");
		case "unreadable":
			// A known cause says what to do about it, and Replace settings file
			// is offered for exactly the causes it tells the reader to replace.
			return sentences(diagnosisKey(input.diagnosis) ?? (rechecks && "saveStatus.guide.rechecks"));
		case "recovery-read":
			return sentences(
				buttons.retry && "saveStatus.guide.recoveryRetry",
				buttons.discard && "saveStatus.guide.recoveryDiscard",
			);
		case "newer-version":
			return sentences("saveStatus.guide.newerVersion");
		default:
			return "";
	}
}
