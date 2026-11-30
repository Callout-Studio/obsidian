/**
 * settings/saveStatusBanner.ts — the "Saving is paused" notice, with the
 * buttons that get saving back.
 *
 * Who calls it. The settings' notices box (declarative/bannerRows.ts) and the
 * callout editor (CalloutEditor.ts), each into an element of its own.
 *
 * The main idea. The words and the buttons come from the same answers
 * (saveStatusCopy.ts), so the text never names a button that is not there.
 * The notice redraws itself when the saving status changes. (The settings keep
 * the same notice through their own redraws, bannerRows.ts, so it remembers an
 * action under way.) The box is every banner's (bannerBox.ts), in the
 * warning colour.
 */
import { setIcon, type App } from "obsidian";
import { t } from "../i18n";
import { reportSettingsSaveFailure } from "../manager/settingsSaveReporter";
import { settingsSaveMessage } from "../manager/settingsSaveMessage";
import { confirmFreshStart } from "../manager/settingsNotices";
import type { SettingsDiagnosis } from "../manager/settingsDiagnosis";
import type { SettingsWriter } from "../manager/SettingsWriter";
import { DESTRUCTIVE_BUTTON_CLASSES } from "../ui/destructiveButton";
import { KeptMascot } from "../ui/mascot/mascotPlaces";
import { ConfirmModal } from "../utils/ConfirmModal";
import { createBanner } from "./bannerBox";
import { diagnosisKey, pausedCopy, type PausedButtons } from "./saveStatusCopy";
import type { SettingsTabPlugin } from "./sections/types";

interface SaveStatusHost {
	app: App;
	settingsWriter: Pick<SettingsWriter, "isFrozen" | "isDestroyed"> &
		Partial<Pick<SettingsWriter, "status" | "hasRecoveryState">>;
}

export interface SaveStatusActions {
	retry?: () => Promise<boolean>;
	startFresh?: () => Promise<boolean>;
	/** Why an unreadable file cannot be used; see manager/settingsDiagnosis.ts. */
	diagnose?: () => Promise<SettingsDiagnosis>;
	replaceUnreadable?: () => Promise<boolean>;
	discardRecoveryCopy?: () => Promise<boolean>;
	/** The settings page; the callout editor sends the reader there to restore a missing file. */
	onSettingsPage?: boolean;
}

/** What the plugin offers for getting saving back; a minimal host may offer none of it. */
export type RecoveryActionHost = Pick<SettingsTabPlugin, "retrySettingsRecovery" | "startFreshSettings" | "recovery">;

/** The settings page's banner actions, from what the plugin offers. */
export function recoveryActionsOf(plugin: RecoveryActionHost): SaveStatusActions {
	const recovery = plugin.recovery;
	return {
		retry: plugin.retrySettingsRecovery ? () => plugin.retrySettingsRecovery!() : undefined,
		startFresh: plugin.startFreshSettings ? () => plugin.startFreshSettings!() : undefined,
		diagnose: recovery ? () => recovery.diagnose() : undefined,
		replaceUnreadable: recovery ? () => recovery.replaceUnreadable() : undefined,
		discardRecoveryCopy: recovery ? () => recovery.discardRecoveryCopy() : undefined,
		onSettingsPage: true,
	};
}

/** Causes the file cannot recover from by waiting, so replacing it is offered. */
const REPLACEABLE: ReadonlySet<SettingsDiagnosis> = new Set([
	"empty",
	"merge-markers",
	"damaged",
	"combined",
	"invalid-entries",
]);

/**
 * Ask, and run `action` only on a yes. Every one of these replaces something,
 * so the yes is red unless `keeps` says the replacement loses nothing.
 */
async function confirmed(
	app: App,
	title: string,
	body: string,
	subtitle: string,
	label: string,
	action: () => Promise<boolean>,
	keeps = false,
): Promise<boolean> {
	const question = new ConfirmModal(app, t(title), t(body), t(label), undefined, keeps ? "cta" : "destructive");
	// A red yes is worrying, so the mascot worries with it, as in every other red question.
	if (!keeps) question.withMascot(t(subtitle));
	return (await question.confirm()) ? action() : false;
}

/**
 * What is running. Restoring (or creating) the missing file only locks the
 * buttons: its words stay in place behind its question and while it saves.
 * Every other action says that it is working.
 */
type RunningAction = "restore" | "check" | "repair";

/** Updates just the banner, preserving the settings page's scroll and form. */
export function renderSaveStatusBanner(
	host: SaveStatusHost,
	container: HTMLElement,
	actions: SaveStatusActions,
): () => void {
	const slot = container.createDiv();
	let active = true,
		running: RunningAction | null = null,
		stillMissing = false;
	let diagnosis: SettingsDiagnosis | null = null,
		diagnosing = false,
		diagnosed = false;
	/**
	 * The brush mascot at the start of the banner's title, in the warning
	 * triangle's place and orange, kept while the banner is drawn again: standing
	 * still while saving is paused (calm, nothing is lost), sad when a save failed.
	 */
	const mascot = new KeptMascot("notice");
	const render = () => {
		if (!active) return;
		slot.empty();
		const status = host.settingsWriter.status;
		const missing = status?.frozenReason === "missing";
		if (!missing) stillMissing = false;
		const busy = running !== null,
			working = busy && running !== "restore";
		const unreadable = status?.reason === "unreadable";
		if (!unreadable) {
			diagnosis = null;
			diagnosed = false;
		} else if (actions.diagnose && !diagnosed && !diagnosing) {
			diagnosing = true;
			void actions
				.diagnose()
				.then(
					(found) => {
						diagnosis = found;
					},
					() => {
						diagnosis = null;
					},
				)
				.finally(() => {
					diagnosing = false;
					diagnosed = true;
					render();
				});
		}
		// A restore that has turned saving back on needs no banner, even while it finishes.
		if (!status?.reason && !host.settingsWriter.isFrozen && !working) return;
		const banner = createBanner(slot, "warning", "cs-readonly-banner");
		// A heading before the prose: the title is the one line everybody reads.
		// Paused and failed are different states — a frozen session is not saving
		// at all, a write failure lost one save — so the title says which rather
		// than picking one word for both.
		const header = banner.createDiv({ cls: "cs-readonly-banner-header" });
		// The brush stands where the warning triangle would, in the same orange;
		// where it cannot be drawn the triangle stays.
		if (!mascot.attach(header, "start"))
			setIcon(header.createSpan({ cls: "cs-readonly-banner-icon" }), "alert-triangle");
		const frozen = host.settingsWriter.isFrozen || !!status?.frozenReason;
		header.createDiv({
			cls: "cs-readonly-banner-title",
			text: t(frozen ? "saveStatus.titlePaused" : "saveStatus.titleFailed"),
		});
		mascot.setMood(frozen ? "hold" : "sad");

		// Every button this state offers, decided once. The buttons below and the
		// words above are drawn from the same answers, so the words cannot name a
		// button that is not there. @see saveStatusCopy.ts
		const replaceable = status?.frozenReason === "unreadable" && diagnosis !== null && REPLACEABLE.has(diagnosis);
		// Not while a file that turned up cannot be read: restoring would only
		// stop again. Check again moves the banner on to that file.
		const restorable = missing && status?.reason !== "unreadable" && !!actions.startFresh;
		const buttons: PausedButtons = {
			restore: restorable ? (host.settingsWriter.hasRecoveryState ? "restore" : "create") : null,
			// Restoring looks for the file itself before it writes, and the plugin
			// keeps looking on its own (manager/pausedRecheck.ts), so a separate
			// check first would be a step for nothing.
			retry: !!actions.retry && !restorable,
			replace: replaceable && !!actions.replaceUnreadable,
			discard: status?.frozenReason === "recovery-read" && !!actions.discardRecoveryCopy,
		};

		if (frozen && status?.reason) {
			for (const text of pausedCopy({
				reason: status.reason,
				frozenReason: status.frozenReason,
				onSettingsPage: !!actions.onSettingsPage,
				kept: !!host.settingsWriter.hasRecoveryState,
				stillMissing: stillMissing && status.reason === "missing",
				diagnosis: unreadable ? diagnosis : null,
				busy: working,
				buttons,
			}))
				banner.createEl("p", { text });
		} else {
			banner.createEl("p", {
				text: working
					? t("saveStatus.working")
					: status?.reason
						? settingsSaveMessage(status.reason)
						: t("settings.readOnly"),
			});
			const detail = !working && unreadable ? diagnosisKey(diagnosis) : undefined;
			if (detail) banner.createEl("p", { text: t(detail), cls: "cs-readonly-banner-detail" });
		}

		const actionsEl = banner.createDiv({ cls: "cs-readonly-banner-actions" });
		const run = async (kind: RunningAction, action: () => Promise<boolean>) => {
			if (running !== null || host.settingsWriter.isDestroyed) return;
			running = kind;
			stillMissing = false;
			render();
			try {
				if (!(await action()) && !host.settingsWriter.status?.reason)
					reportSettingsSaveFailure(host.settingsWriter, undefined, t("saveStatus.retryFailed"));
			} catch (error) {
				console.error("[callout-studio] saving recovery action failed", error);
				reportSettingsSaveFailure(host.settingsWriter, error);
			} finally {
				running = null;
				stillMissing = kind === "check" && host.settingsWriter.status?.reason === "missing";
				// The file may be a different kind of broken now; look again.
				diagnosed = false;
				render();
			}
		};
		if (buttons.restore) {
			const recovered = buttons.restore === "restore";
			const restore = actionsEl.createEl("button", {
				text: t(recovered ? "saveStatus.restoreSettings" : "saveStatus.createSettingsFile"),
				// Creating a file from what is shown is never the main button:
				// that may be only the built-ins.
				cls: recovered ? "mod-cta" : "",
			});
			restore.disabled = busy;
			restore.addEventListener("click", () => {
				void run("restore", () => confirmFreshStart(host.app, null, actions.startFresh!, recovered));
			});
		}
		if (buttons.replace) {
			// A file a sync service combined still holds every setting, and
			// replacing it keeps them all: the step to take, not a warning. Every
			// other cause loses what the file held (an exact copy is kept first).
			const keeps = diagnosis === "combined";
			const replace = actionsEl.createEl("button", {
				text: t("saveStatus.replaceUnreadable"),
				cls: keeps ? "mod-cta" : DESTRUCTIVE_BUTTON_CLASSES,
			});
			replace.disabled = busy;
			const body = keeps ? "confirm.replaceUnreadableSalvage" : "confirm.replaceUnreadable";
			// Keeping everything was promised, so look once more after the yes: a
			// file that has since become another kind of broken is not replaced,
			// and the banner diagnoses it again and says what it is now.
			const replaceNow =
				keeps && actions.diagnose
					? async () =>
							["combined", "readable"].includes(await actions.diagnose!()) && actions.replaceUnreadable!()
					: actions.replaceUnreadable!;
			replace.addEventListener("click", () => {
				void run("repair", () =>
					confirmed(
						host.app,
						"confirm.titleReplaceUnreadable",
						body,
						"confirm.subtitleReplaceUnreadable",
						"saveStatus.replaceUnreadable",
						replaceNow,
						keeps,
					),
				);
			});
		}
		if (buttons.discard) {
			const discard = actionsEl.createEl("button", {
				text: t("saveStatus.discardRecoveryCopy"),
				cls: DESTRUCTIVE_BUTTON_CLASSES,
			});
			discard.disabled = busy;
			discard.addEventListener("click", () => {
				void run("repair", () =>
					confirmed(
						host.app,
						"confirm.titleDiscardRecoveryCopy",
						"confirm.discardRecoveryCopy",
						"confirm.subtitleDiscardRecoveryCopy",
						"saveStatus.discardRecoveryCopy",
						actions.discardRecoveryCopy!,
					),
				);
			});
		}
		if (buttons.retry) {
			const retry = actionsEl.createEl("button", {
				text: t(missing ? "saveStatus.checkAgain" : "saveStatus.tryAgain"),
				cls: missing || replaceable ? "" : "mod-cta",
			});
			retry.disabled = busy;
			retry.addEventListener("click", () => {
				void run("check", actions.retry!);
			});
		}
	};
	const unsubscribe = host.settingsWriter.status?.subscribe(render);
	render();
	return () => {
		active = false;
		mascot.detach();
		unsubscribe?.();
	};
}
